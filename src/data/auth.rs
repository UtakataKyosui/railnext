use axum::http::HeaderMap;
use better_auth::{
    adapters::MemoryDatabaseAdapter,
    plugins::{EmailPasswordPlugin, SessionManagementPlugin},
    AuthBuilder, AuthConfig, AuthRequest, AuthSession as AuthSessionTrait, BetterAuth, HttpMethod,
    SameSite, UserOps,
};
use std::{collections::HashMap, sync::Arc};
use tokio::sync::OnceCell;
use url::Url;

use crate::views::auth::AuthenticatedProfileResponse;

type BridgeAuth = BetterAuth<MemoryDatabaseAdapter>;
type BridgeResult<T> = std::result::Result<T, String>;

const DEFAULT_AUTH_SECRET: &str = "development-better-auth-secret-key-32";
const DEFAULT_AUTH_BASE_URL: &str = "http://localhost:3000";
const DEFAULT_COOKIE_NAME: &str = "loco-better-auth.session-token";
const AUTH_SECRET_ENV: &str = "BETTER_AUTH_SECRET";

static AUTH: OnceCell<Arc<BridgeAuth>> = OnceCell::const_new();

/// Returns the shared Better Auth instance for the process.
///
/// # Errors
///
/// Returns an error when the Better Auth bridge cannot be initialized from the
/// current environment configuration.
pub async fn auth_instance() -> BridgeResult<Arc<BridgeAuth>> {
    AUTH.get_or_try_init(build_auth).await.map(Arc::clone)
}

/// Resolves the current authenticated user from the Better Auth session cookie.
///
/// # Errors
///
/// Returns an error when the Better Auth bridge cannot load or resolve the
/// incoming session state.
pub async fn current_session_from_headers(
    headers: &HeaderMap,
) -> BridgeResult<Option<AuthenticatedProfileResponse>> {
    let auth = auth_instance().await?;
    let auth_request = AuthRequest::from_parts(
        HttpMethod::Get,
        "/api/auth/get-session".to_string(),
        headers_to_hash_map(headers),
        None,
        HashMap::new(),
    );

    let Some(token) = auth.session_manager().extract_session_token(&auth_request) else {
        return Ok(None);
    };

    let Some(session) = auth
        .session_manager()
        .get_session(&token)
        .await
        .map_err(|error| error.to_string())?
    else {
        return Ok(None);
    };

    let Some(user) = auth
        .database()
        .get_user_by_id(session.user_id())
        .await
        .map_err(|error| error.to_string())?
    else {
        return Ok(None);
    };

    Ok(Some(AuthenticatedProfileResponse::from_auth_entities(
        &session, &user,
    )))
}

async fn build_auth() -> BridgeResult<Arc<BridgeAuth>> {
    let base_url = read_string_env("BETTER_AUTH_BASE_URL", DEFAULT_AUTH_BASE_URL);
    let trusted_origins = read_trusted_origins(&base_url);
    let secret = read_auth_secret(&base_url)?;

    let mut config = AuthConfig::new(secret)
        .app_name("LocoWithNextJS")
        .base_url(base_url)
        .base_path("/api/auth")
        .password_min_length(8)
        .trusted_origins(trusted_origins);

    config.session.cookie_name = read_string_env("BETTER_AUTH_COOKIE_NAME", DEFAULT_COOKIE_NAME);
    config.session.cookie_secure = read_optional_bool_env("BETTER_AUTH_COOKIE_SECURE")
        .unwrap_or_else(|| default_cookie_secure(&config.base_url));
    config.session.cookie_http_only = read_bool_env("BETTER_AUTH_COOKIE_HTTP_ONLY", true);
    config.session.cookie_same_site =
        read_same_site_env("BETTER_AUTH_COOKIE_SAME_SITE", SameSite::Lax)?;

    AuthBuilder::new(config)
        .database(MemoryDatabaseAdapter::new())
        .plugin(EmailPasswordPlugin::new().enable_signup(true))
        .plugin(SessionManagementPlugin::new())
        .build()
        .await
        .map(Arc::new)
        .map_err(|error| error.to_string())
}

fn read_auth_secret(base_url: &str) -> BridgeResult<String> {
    if let Some(secret) = read_optional_string_env(AUTH_SECRET_ENV) {
        return Ok(secret);
    }

    if is_local_environment() || is_local_origin(base_url) {
        return Ok(DEFAULT_AUTH_SECRET.to_string());
    }

    Err(format!(
        "{AUTH_SECRET_ENV} must be set outside local development and test environments"
    ))
}

fn headers_to_hash_map(headers: &HeaderMap) -> HashMap<String, String> {
    headers
        .iter()
        .filter_map(|(name, value)| {
            value
                .to_str()
                .ok()
                .map(|value| (name.to_string(), value.to_string()))
        })
        .collect()
}

fn read_optional_string_env(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

fn read_string_env(name: &str, default: &str) -> String {
    read_optional_string_env(name).unwrap_or_else(|| default.to_string())
}

fn read_optional_bool_env(name: &str) -> Option<bool> {
    std::env::var(name)
        .ok()
        .map(|value| value.trim().eq_ignore_ascii_case("true"))
}

fn read_bool_env(name: &str, default: bool) -> bool {
    read_optional_bool_env(name).unwrap_or(default)
}

fn read_same_site_env(name: &str, default: SameSite) -> BridgeResult<SameSite> {
    match read_optional_string_env(name)
        .as_deref()
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        None => Ok(default),
        Some("strict") => Ok(SameSite::Strict),
        Some("lax") => Ok(SameSite::Lax),
        Some("none") => Ok(SameSite::None),
        Some(value) => Err(format!(
            "{name} must be one of: strict, lax, none. Received: {value}"
        )),
    }
}

fn default_cookie_secure(base_url: &str) -> bool {
    !is_local_environment() || !is_local_origin(base_url)
}

fn is_local_environment() -> bool {
    cfg!(test)
        || std::env::var("LOCO_ENV").ok().is_some_and(|value| {
            ["development", "dev", "test"]
                .iter()
                .any(|candidate| value.eq_ignore_ascii_case(candidate))
        })
}

fn is_local_origin(base_url: &str) -> bool {
    Url::parse(base_url)
        .ok()
        .and_then(|url| url.host_str().map(is_local_host))
        .unwrap_or(false)
}

fn is_local_host(host: &str) -> bool {
    matches!(host, "localhost" | "127.0.0.1" | "::1")
}

fn read_trusted_origins(base_url: &str) -> Vec<String> {
    let mut origins = vec![base_url.to_string()];

    if is_local_environment() || is_local_origin(base_url) {
        origins.extend([
            "http://localhost:3000".to_string(),
            "http://127.0.0.1:3000".to_string(),
        ]);
    }

    if let Ok(extra_origins) = std::env::var("BETTER_AUTH_TRUSTED_ORIGINS") {
        origins.extend(
            extra_origins
                .split(',')
                .map(str::trim)
                .filter(|origin| !origin.is_empty())
                .map(ToOwned::to_owned),
        );
    }

    origins.sort();
    origins.dedup();
    origins
}
