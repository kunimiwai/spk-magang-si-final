import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";
import { AuthService } from "./auth.service";
import { AuthGuard, type AuthenticatedRequest } from "./auth.guard";
import type { Request } from "express";

class LoginDto {
  @IsEmail() @MaxLength(190) email!: string;
  @IsString() @MinLength(8) @MaxLength(128) password!: string;
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(200)
  login(@Req() request: Request, @Body() body: LoginDto) {
    return this.auth.login(body.email, body.password, request.ip);
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return {
      id: request.user!.sub,
      name: request.user!.name,
      email: request.user!.email,
      role: request.user!.role,
    };
  }
}
