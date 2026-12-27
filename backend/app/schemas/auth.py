from __future__ import annotations

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=255)


class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    role: str


class CompanyPublic(BaseModel):
    id: str
    name: str


class AuthSessionResponse(BaseModel):
    user: UserPublic
    company: CompanyPublic


class LogoutResponse(BaseModel):
    status: str = "logged_out"
