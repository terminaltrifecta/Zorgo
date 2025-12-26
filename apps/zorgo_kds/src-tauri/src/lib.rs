// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use tauri::{Emitter, Window};
use tauri_plugin_oauth::start;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn start_oauth_server(window: Window) -> Result<u16, String> {
    start(move |url| {
        // Validate and emit the OAuth redirect URL to the frontend
        if let Err(e) = window.emit("oauth://url", url) {
            eprintln!("Failed to emit OAuth URL: {}", e);
        }
    })
    .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_oauth::init())
        .invoke_handler(tauri::generate_handler![greet, start_oauth_server])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
