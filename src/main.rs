use axum::{
    Json, Router,
    extract::{Path, Query, Request, State},
    response::Html,
    routing::{get, patch, post},
};
use serde::Deserialize;
use serde_json::{Value, json};
use soyle::{Api, Worker, body, clean, encoded, error, parse, serve, token};
use std::{collections::VecDeque, sync::Arc, time::Instant};
use tokio::sync::{Mutex, RwLock};

#[derive(Default)]
struct Session {
    drafts: VecDeque<(String, Option<String>, Vec<u8>)>,
    rows: Vec<(Value, Option<Vec<u8>>)>,
}
struct App {
    catalog: Value,
    session: Mutex<Session>,
    activity: RwLock<()>,
    scoring: Worker,
    speech: Worker,
}
type Shared = Arc<App>;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Submission {
    task: String,
    text: String,
    draft: Option<String>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Review {
    text: String,
    scores: Option<[u8; 3]>,
    tip: Option<String>,
}

async fn tasks(State(app): State<Shared>) -> Json<Value> {
    Json(app.catalog.clone())
}
#[derive(Deserialize)]
struct AudioOptions {
    task: Option<String>,
}
async fn audio(
    State(app): State<Shared>,
    Query(options): Query<AudioOptions>,
    req: Request,
) -> Api<Json<Value>> {
    if options
        .task
        .as_ref()
        .is_some_and(|id| app.catalog["tasks"].get(id).is_none())
    {
        return Err(error(422, "Нет такого задания."));
    }
    let _active = app.activity.read().await;
    let pcm = body(req, true).await?;
    let start = Instant::now();
    let mut data = app
        .speech
        .call(json!({"op":"speech","pcm":encoded(&pcm),"task":options.task}))
        .await?;
    let id = token();
    let mut s = app.session.lock().await;
    if s.drafts.len() >= 5 {
        s.drafts.pop_front();
    }
    data["ms"] = json!(start.elapsed().as_millis());
    data["draft"] = json!(id);
    s.drafts.push_back((id, options.task, pcm));
    Ok(Json(data))
}

async fn submit(State(app): State<Shared>, req: Request) -> Api<Json<Value>> {
    let _active = app.activity.read().await;
    let data: Submission = parse(req).await?;
    if app.catalog["tasks"].get(&data.task).is_none() {
        return Err(error(422, "Нет такого задания."));
    }
    let text = clean(&data.text, 1500)?;
    let mut row = app
        .scoring
        .call(json!({"op":"score","task":data.task,"text":text}))
        .await?;
    let mut s = app.session.lock().await;
    if s.rows.len() >= 60 {
        return Err(error(409, "В классе уже 60 ответов. Очистите сессию."));
    }
    let clip = if let Some(id) = data.draft {
        let pos = s
            .drafts
            .iter()
            .position(|(key, _, _)| *key == id)
            .ok_or_else(|| error(410, "Запись устарела. Запиши ещё раз."))?;
        if s.drafts[pos]
            .1
            .as_ref()
            .is_some_and(|task| *task != data.task)
        {
            return Err(error(422, "Запись относится к другому заданию."));
        }
        s.drafts.remove(pos).map(|(_, _, pcm)| pcm)
    } else {
        None
    };
    row["id"] = json!(token());
    row["audio"] = json!(clip.is_some());
    row["reviewed"] = json!(false);
    s.rows.push((row.clone(), clip));
    Ok(Json(row))
}

async fn overview(State(app): State<Shared>) -> Json<Value> {
    let s = app.session.lock().await;
    let items: Vec<_> = s.rows.iter().rev().map(|(r, _)| r).collect();
    let mut weak = [0; 3];
    let mut issues = std::collections::BTreeMap::new();
    for r in &items {
        for (i, count) in weak.iter_mut().enumerate() {
            if r["scores"][i].as_u64().unwrap_or(0) < 2 {
                *count += 1;
            }
        }
        let kind = r["kind"].as_str().unwrap_or_default();
        if kind != "Цель достигнута" {
            *issues.entry(kind).or_insert(0) += 1;
        }
    }
    Json(json!({"items":items,"count":items.len(),"weak":weak,"issues":issues}))
}

fn wav(pcm: &[u8]) -> Vec<u8> {
    let n = pcm.len() as u32;
    let mut out = Vec::with_capacity(44 + pcm.len());
    out.extend(b"RIFF");
    out.extend((36 + n).to_le_bytes());
    out.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
    out.extend(16000u32.to_le_bytes());
    out.extend(32000u32.to_le_bytes());
    out.extend(b"\x02\0\x10\0data");
    out.extend(n.to_le_bytes());
    out.extend(pcm);
    out
}

async fn listen(
    State(app): State<Shared>,
    Path(id): Path<String>,
) -> Api<impl axum::response::IntoResponse> {
    let s = app.session.lock().await;
    let bytes = s
        .rows
        .iter()
        .find(|(r, _)| r["id"] == id)
        .and_then(|(_, c)| c.as_deref())
        .ok_or_else(|| error(404, "Нет записи."))?;
    Ok(([("content-type", "audio/wav")], wav(bytes)))
}

async fn update(
    State(app): State<Shared>,
    Path(id): Path<String>,
    req: Request,
) -> Api<Json<Value>> {
    let _active = app.activity.read().await;
    let data: Review = parse(req).await?;
    let text = clean(&data.text, 1500)?;
    if data
        .scores
        .is_some_and(|scores| scores.iter().any(|n| *n > 2))
    {
        return Err(error(422, "Проверьте баллы."));
    }
    let tip = data.tip.map(|tip| clean(&tip, 400)).transpose()?;
    let missing = || error(404, "Ответ не найден.");
    let old = app
        .session
        .lock()
        .await
        .rows
        .iter()
        .find(|(r, _)| r["id"] == id)
        .ok_or_else(missing)?
        .0
        .clone();
    let mut row = app
        .scoring
        .call(json!({"op":"score","task":old["task"],"text":text}))
        .await?;
    row["reviewed"] = json!(true);
    row["id"] = json!(id);
    row["audio"] = old["audio"].clone();
    if let Some(scores) = data.scores {
        row["scores"] = json!(scores);
    }
    if let Some(tip) = tip {
        row["tip"] = json!(tip);
    }
    let mut s = app.session.lock().await;
    let (saved, _) = s
        .rows
        .iter_mut()
        .find(|(r, _)| r["id"] == id)
        .ok_or_else(missing)?;
    if *saved != old {
        return Err(error(409, "Ответ уже изменён. Обновите сводку."));
    }
    *saved = row.clone();
    Ok(Json(row))
}
async fn clear(State(app): State<Shared>) -> Api<Json<Value>> {
    let _exclusive = app
        .activity
        .try_write()
        .map_err(|_| error(409, "Дождитесь завершения обработки."))?;
    *app.session.lock().await = Session::default();
    Ok(Json(json!({"ok":true})))
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let scoring = Worker::new(false);
    let catalog = scoring.call(json!({"op":"tasks"})).await.map_err(|_| {
        std::io::Error::other("Cannot start Python worker. Check .venv and worker.py.")
    })?;
    let app = Arc::new(App {
        catalog,
        session: Default::default(),
        activity: Default::default(),
        scoring,
        speech: Worker::speech(),
    });
    let router = Router::new()
        .route(
            "/",
            get(|| async { Html(include_str!("../web/index.html")) }),
        )
        .route(
            "/ui.js",
            get(|| async {
                (
                    [("content-type", "text/javascript")],
                    include_str!("../web/ui.js"),
                )
            }),
        )
        .route(
            "/route.svg",
            get(|| async {
                (
                    [("content-type", "image/svg+xml")],
                    include_str!("../web/route.svg"),
                )
            }),
        )
        .route("/api/tasks", get(tasks))
        .route("/api/audio", post(audio))
        .route("/api/answers", post(submit))
        .route("/api/class", get(overview).delete(clear))
        .route("/api/class/{id}", patch(update))
        .route("/api/class/{id}/wav", get(listen))
        .with_state(app);
    serve(router, false).await
}
