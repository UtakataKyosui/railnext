use axum::{
    body::to_bytes,
    extract::Request,
    http::{HeaderMap, HeaderName, HeaderValue, Method, StatusCode},
};
use better_auth::{AuthError, AuthRequest, AuthResponse, HttpMethod};
use loco_rs::prelude::*;
use serde_json::json;
use std::collections::HashMap;

use crate::data::auth as auth_bridge;

const MAX_AUTH_BODY_BYTES: usize = 2 * 1024 * 1024;

#[derive(Debug)]
enum RequestConversionError {
    BadRequest(String),
    PayloadTooLarge,
}

#[debug_handler]
async fn current_user(headers: HeaderMap) -> Response {
    match auth_bridge::current_session_from_headers(&headers).await {
        Ok(Some(profile)) => (StatusCode::OK, Json(profile)).into_response(),
        Ok(None) => error_response(StatusCode::UNAUTHORIZED, "Authentication required"),
        Err(error) => internal_error_response("failed to resolve current auth session", &error),
    }
}

#[debug_handler]
async fn proxy(request: Request) -> Response {
    let auth = match auth_bridge::auth_instance().await {
        Ok(auth) => auth,
        Err(error) => return internal_error_response("failed to initialize auth bridge", &error),
    };

    let auth_request = match convert_axum_request(request).await {
        Ok(request) => request,
        Err(RequestConversionError::BadRequest(error)) => {
            return error_response(StatusCode::BAD_REQUEST, &error);
        }
        Err(RequestConversionError::PayloadTooLarge) => {
            return error_response(StatusCode::PAYLOAD_TOO_LARGE, "Auth payload too large");
        }
    };

    match auth.handle_request(auth_request).await {
        Ok(response) => convert_auth_response(response),
        Err(error) => convert_auth_error(&error),
    }
}

#[must_use]
pub fn routes() -> Routes {
    Routes::new()
        .add("/api/me", get(current_user))
        .add("/api/auth/{*path}", get(proxy))
        .add("/api/auth/{*path}", post(proxy))
        .add("/api/auth/{*path}", put(proxy))
        .add("/api/auth/{*path}", patch(proxy))
        .add("/api/auth/{*path}", delete(proxy))
}

async fn convert_axum_request(
    request: Request,
) -> std::result::Result<AuthRequest, RequestConversionError> {
    let (parts, body) = request.into_parts();

    let method = match parts.method {
        Method::GET => HttpMethod::Get,
        Method::POST => HttpMethod::Post,
        Method::PUT => HttpMethod::Put,
        Method::DELETE => HttpMethod::Delete,
        Method::PATCH => HttpMethod::Patch,
        Method::OPTIONS => HttpMethod::Options,
        Method::HEAD => HttpMethod::Head,
        _ => {
            return Err(RequestConversionError::BadRequest(
                "Unsupported HTTP method".to_string(),
            ));
        }
    };

    let mut headers = HashMap::new();
    for (name, value) in &parts.headers {
        if let Ok(value) = value.to_str() {
            headers.insert(name.to_string(), value.to_string());
        }
    }

    let mut query = HashMap::new();
    if let Some(query_string) = parts.uri.query() {
        for (key, value) in url::form_urlencoded::parse(query_string.as_bytes()) {
            query.insert(key.to_string(), value.to_string());
        }
    }

    let body = to_bytes(body, MAX_AUTH_BODY_BYTES).await.map_err(|error| {
        if error.to_string().contains("length limit exceeded") {
            RequestConversionError::PayloadTooLarge
        } else {
            RequestConversionError::BadRequest("Unable to read auth request body".to_string())
        }
    })?;

    Ok(AuthRequest::from_parts(
        method,
        parts.uri.path().to_string(),
        headers,
        (!body.is_empty()).then_some(body.to_vec()),
        query,
    ))
}

fn convert_auth_response(auth_response: AuthResponse) -> Response {
    let mut response = Response::builder().status(
        StatusCode::from_u16(auth_response.status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR),
    );

    for (name, value) in auth_response.headers {
        if let (Ok(header_name), Ok(header_value)) = (
            HeaderName::from_bytes(name.as_bytes()),
            HeaderValue::from_str(&value),
        ) {
            response = response.header(header_name, header_value);
        }
    }

    response
        .body(axum::body::Body::from(auth_response.body))
        .unwrap_or_else(|_| {
            error_response(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error")
        })
}

fn convert_auth_error(error: &AuthError) -> Response {
    let status =
        StatusCode::from_u16(error.status_code()).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    if error.status_code() == 500 {
        tracing::error!(status = error.status_code(), error = %error, "better auth returned an internal error");
        error_response(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error")
    } else {
        error_response(status, &error.to_string())
    }
}

fn internal_error_response(context: &str, error: &str) -> Response {
    tracing::error!(%context, error = %error, "auth bridge internal error");
    error_response(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error")
}

fn error_response(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "message": message }))).into_response()
}
