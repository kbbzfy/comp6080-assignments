# Frontend API Contract (for Backend Teammate)

## Auth

### POST `/admin/auth/register`
- request body:
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "Andre"
}
```
- success response:
```json
{
  "token": "jwt-or-random-token"
}
```
- error response:
```json
{
  "error": "human readable message"
}
```

### POST `/admin/auth/login`
- request body:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```
- success response:
```json
{
  "token": "jwt-or-random-token"
}
```
- error response:
```json
{
  "error": "human readable message"
}
```

### POST `/admin/auth/logout`
- headers:
  - `Authorization: Bearer <token>`
- success response:
```json
{}
```
- error response:
```json
{
  "error": "human readable message"
}
```

## Store

### GET `/store`
- headers:
  - `Authorization: Bearer <token>`
- success response (frontend currently expects this shape):
```json
{
  "presentations": [
    {
      "id": "uuid",
      "name": "Demo",
      "description": "desc",
      "thumbnail": "",
      "slides": [
        { "id": "uuid", "elements": [] }
      ]
    }
  ]
}
```
- error response:
```json
{
  "error": "human readable message"
}
```

### PUT `/store`
- headers:
  - `Authorization: Bearer <token>`
- request body:
```json
{
  "store": {
    "presentations": []
  }
}
```
- success response:
```json
{}
```
- error response:
```json
{
  "error": "human readable message"
}
```

## Notes
- Frontend reads backend port from `frontend/backend.config.json`.
- If backend wants to support extra fields, keep the fields above backward-compatible.
