//! Separate, key-protected developer tool. No classroom routes or data.
use axum::{
    Json, Router,
    extract::{Path, Request, State},
    response::Html,
    routing::{get, post},
};
use serde::Deserialize;
use serde_json::{Value, json};
use soyle::{Api, Worker, body, clean, encoded, error, parse, serve};
use std::time::Instant;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Sample {
    text: String,
}

async fn evaluate(
    State(worker): State<Worker>,
    Path((task, mode)): Path<(String, String)>,
    req: Request,
) -> Api<Json<Value>> {
    if !matches!(task.as_str(), "route" | "tea" | "day") {
        return Err(error(422, "Неизвестное задание."));
    }
    let mut input = json!({"op":"gemini","task":task});
    match mode.as_str() {
        "audio" => input["pcm"] = json!(encoded(&body(req, true).await?)),
        "text" => input["text"] = json!(clean(&parse::<Sample>(req).await?.text, 1500)?),
        _ => return Err(error(422, "Неизвестный формат.")),
    }
    let start = Instant::now();
    let mut output = worker.call(input).await?;
    output["ms"] = json!(start.elapsed().as_millis());
    Ok(Json(output))
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let worker = Worker::new(true);
    let tasks = worker
        .call(json!({"op":"tasks"}))
        .await
        .map_err(|_| std::io::Error::other("Check .venv and worker.py"))?;
    let router = Router::new()
        .route(
            "/",
            get(|| async { Html(include_str!("../../lab/index.html")) }),
        )
        .route(
            "/lab.js",
            get(|| async {
                (
                    [("content-type", "text/javascript")],
                    include_str!("../../lab/lab.js"),
                )
            }),
        )
        .route("/api/tasks", get(move || async move { Json(tasks) }))
        .route("/api/evaluate/{task}/{mode}", post(evaluate))
        .with_state(worker);
    serve(router, true).await
}
