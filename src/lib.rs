use axum::{
    Json, Router,
    body::to_bytes,
    extract::Request,
    http::{Method, StatusCode},
    middleware::{self, Next},
    response::IntoResponse,
    routing::get,
};
use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Value, json};
use std::{io, process::Stdio, sync::Arc, time::Duration};
use subtle::ConstantTimeEq;
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::{Child, ChildStdin, ChildStdout, Command},
    sync::Mutex,
    time::timeout,
};

pub type Api<T> = Result<T, (StatusCode, Json<Value>)>;
pub fn error(code: u16, detail: &str) -> (StatusCode, Json<Value>) {
    (
        StatusCode::from_u16(code).unwrap(),
        Json(json!({"detail":detail})),
    )
}
pub fn token() -> String {
    uuid::Uuid::new_v4().simple().to_string()
}

// One persistent process, no internal TCP listener. Only return the process
// to the slot after reading an entire response. Cancellation drops it too.
struct Python {
    _process: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
}
impl Python {
    fn spawn(lab: bool) -> io::Result<Self> {
        let mut cmd = Command::new(if cfg!(windows) {
            ".venv/Scripts/python.exe"
        } else {
            ".venv/bin/python"
        });
        cmd.args(["-I", "-X", "utf8", "-u", "worker.py"])
            .env_remove("TEACHER_KEY")
            .kill_on_drop(true)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped());
        if lab {
            cmd.arg("--lab");
        } else {
            cmd.env("OPENBLAS_NUM_THREADS", "1")
                .env_remove("GEMINI_API_KEY")
                .env_remove("GOOGLE_API_KEY");
        }
        let mut process = cmd.spawn()?;
        Ok(Self {
            input: process.stdin.take().unwrap(),
            output: BufReader::new(process.stdout.take().unwrap()),
            _process: process,
        })
    }
    async fn exchange(&mut self, request: &Value) -> io::Result<Value> {
        let mut line = serde_json::to_vec(request)?;
        line.push(b'\n');
        self.input.write_all(&line).await?;
        self.input.flush().await?;
        let mut response = String::new();
        self.output.read_line(&mut response).await?;
        Ok(serde_json::from_str(&response)?)
    }
}

#[derive(Clone)]
pub struct Worker {
    slot: Arc<Mutex<Option<Python>>>,
    // User requests retain the one-in-flight limit. Warmup owns the process
    // slot only, so the first real request can wait for it without a 429.
    active: Arc<Mutex<()>>,
    lab: bool,
}
impl Worker {
    pub fn new(lab: bool) -> Self {
        Self {
            slot: Default::default(),
            active: Default::default(),
            lab,
        }
    }
    pub fn speech() -> Self {
        let worker = Self::new(false);
        if std::env::var("ASR_PRELOAD").as_deref() == Ok("0") {
            return worker;
        }
        // Reserve the brand-new slot before exposing it to the router.
        // Dropping a pending request will not cancel this separate task.
        let mut slot = worker.slot.clone().try_lock_owned().expect("new ASR slot");
        let limit = std::env::var("ASR_PRELOAD_TIMEOUT_MS")
            .ok()
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(45_000)
            .clamp(100, 150_000);
        tokio::spawn(async move {
            if let Ok(mut py) = Python::spawn(false) {
                let ready = timeout(
                    Duration::from_millis(limit),
                    py.exchange(&json!({"op":"warmup"})),
                )
                .await;
                if let Ok(Ok(reply)) = ready
                    && reply.get("error").is_none()
                    && reply["model"].is_string()
                    && reply["device"].is_string()
                {
                    eprintln!(
                        "ASR ready ({}, {})",
                        reply["model"].as_str().unwrap_or_default(),
                        reply["device"].as_str().unwrap_or_default()
                    );
                    *slot = Some(py);
                    return;
                }
                // On timeout, EOF or a failed initialization, never reuse a
                // process which might still emit an old reply on stdout.
                drop(py);
            }
            eprintln!("ASR preload failed. Retrying on the next recording.");
        });
        worker
    }

    pub async fn call(&self, request: Value) -> Api<Value> {
        let _request = self
            .active
            .try_lock()
            .map_err(|_| error(429, "Обработка занята. Повторите запрос чуть позже."))?;
        let mut slot = self.slot.lock().await;
        let fail = || error(503, "Проверьте установку Python и запустите сервер снова.");
        let mut py = match slot.take() {
            Some(p) => p,
            None => Python::spawn(self.lab).map_err(|_| fail())?,
        };
        // Long recordings can take longer than 35 seconds on CPU.
        let seconds = if request["op"] == "speech" { 150 } else { 35 };
        // A local transcription has no external effects. If its process
        // disappears, retry the same clip once within the original deadline.
        // Never replay the lab, teacher actions or a timed-out call.
        let result = timeout(Duration::from_secs(seconds), async {
            let reply = py.exchange(&request).await;
            if reply.is_err() && !self.lab && request["op"] == "speech" {
                py = Python::spawn(false)?;
                return py.exchange(&request).await;
            }
            reply
        })
        .await
        .map_err(|_| error(504, "Время обработки истекло."))?
        .map_err(|_| fail())?;
        *slot = Some(py);
        if let Some(reason) = result["error"].as_str() {
            return Err(error(502, reason));
        }
        Ok(result)
    }
}

pub async fn body(req: Request, binary: bool) -> Api<Vec<u8>> {
    let (mime, limit) = if binary {
        ("application/octet-stream", 1_920_000)
    } else {
        ("application/json", 16_000)
    };
    let actual = req
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').next());
    if actual != Some(mime) {
        return Err(error(415, "Неверный формат данных."));
    }
    let bytes = timeout(Duration::from_secs(10), to_bytes(req.into_body(), limit))
        .await
        .map_err(|_| error(408, "Не удалось получить данные вовремя."))?
        .map_err(|_| error(413, "Слишком большой ответ."))?;
    if binary && (bytes.len() < 16000 || bytes.len() % 2 != 0) {
        return Err(error(422, "Нужна запись от 0,5 до 60 секунд."));
    }
    Ok(bytes.to_vec())
}
pub fn encoded(pcm: &[u8]) -> String {
    STANDARD.encode(pcm)
}

pub async fn parse<T: serde::de::DeserializeOwned>(req: Request) -> Api<T> {
    serde_json::from_slice(&body(req, false).await?)
        .map_err(|_| error(422, "Проверьте текст и баллы."))
}
pub fn clean(text: &str, limit: usize) -> Api<String> {
    let s = text.trim();
    if s.is_empty() || s.chars().count() > limit {
        return Err(error(422, "Проверьте длину текста."));
    }
    Ok(s.to_owned())
}

pub async fn serve(router: Router, lab: bool) -> io::Result<()> {
    let port = std::env::var("SOYLE_PORT")
        .ok()
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(if lab { 8766 } else { 8765 });
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await?;
    let port = listener.local_addr()?.port();
    let auth = if lab {
        token()
    } else {
        std::env::var("TEACHER_KEY")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(token)
    };
    println!(
        "http://127.0.0.1:{port}/\n{} key: {auth}",
        if lab { "Lab" } else { "Teacher" }
    );
    let auth = Arc::new(format!("Bearer {auth}"));
    let check = move |req: Request, next: Next| {
        let auth = auth.clone();
        async move {
            if let Err((status, message)) = authorize(&req, port, lab, &auth) {
                return (status, message).into_response();
            }
            let mut res = next.run(req).await;
            const POLICY: &str = concat!(
                "default-src 'self'; object-src 'none'; base-uri 'none'; ",
                "frame-ancestors 'none'; media-src 'self' blob:; form-action 'self'"
            );
            for (name, value) in [
                ("cache-control", "no-store"),
                ("x-content-type-options", "nosniff"),
                ("referrer-policy", "no-referrer"),
                (
                    "permissions-policy",
                    "microphone=(self), camera=(), geolocation=()",
                ),
                ("content-security-policy", POLICY),
            ] {
                res.headers_mut().insert(name, value.parse().unwrap());
            }
            res
        }
    };
    let router = router
        .route(
            "/style.css",
            get(|| async {
                (
                    [("content-type", "text/css")],
                    include_str!("../web/style.css"),
                )
            }),
        )
        .route(
            "/audio.js",
            get(|| async {
                (
                    [("content-type", "text/javascript")],
                    include_str!("../web/audio.js"),
                )
            }),
        )
        .layer(middleware::from_fn(check));
    axum::serve(listener, router).await
}

fn authorize(req: &Request, port: u16, lab: bool, auth: &str) -> Api<()> {
    let header = |name: &str| {
        req.headers()
            .get(name)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
    };
    let host = header("host");
    if host != format!("127.0.0.1:{port}") && host != format!("localhost:{port}") {
        return Err(error(400, "Недопустимый адрес."));
    }
    if (req.headers().contains_key("origin") && header("origin") != format!("http://{host}"))
        || (req.method() != Method::GET && header("x-soyle") != "1")
    {
        return Err(error(403, "Запрос отклонён."));
    }
    let path = req.uri().path();
    if (path.starts_with("/api/class") || lab && path.starts_with("/api/"))
        && !bool::from(header("authorization").as_bytes().ct_eq(auth.as_bytes()))
    {
        return Err(error(401, "Проверьте ключ доступа."));
    }
    Ok(())
}
