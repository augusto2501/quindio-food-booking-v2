import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import {
  loginSchema,
  registerSchema,
  type SessionResponse,
  type UserProfile,
} from '@qfb/contracts';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import type { Env } from '../../../shared/config/env.js';
import { CurrentUser, Public, type AuthenticatedUser } from '../../../shared/security/index.js';
import { AuthService, type IssuedSession } from '../application/auth.service.js';
import { invalidSession } from '../domain/errors.js';
import { CsrfHeaderGuard } from './csrf-header.guard.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './session-cookie.js';

const MINUTE = 60_000;

@Controller('auth')
export class AuthController {
  private readonly secureCookie: boolean;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.secureCookie = config.get('COOKIE_SECURE', { infer: true });
  }

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  async register(
    @Body({ schema: registerSchema }) body: z.output<typeof registerSchema>,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const session = await this.auth.register(body);
    return this.respond(res, session);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: MINUTE } })
  async login(
    @Body({ schema: loginSchema }) body: z.output<typeof loginSchema>,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const session = await this.auth.login(body.email, body.password);
    return this.respond(res, session);
  }

  /** Renueva el access token con la cookie HttpOnly (rotándola). */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @UseGuards(CsrfHeaderGuard)
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<SessionResponse> {
    const token = readRefreshCookie(req, this.secureCookie);
    if (!token) throw invalidSession();
    try {
      return this.respond(res, await this.auth.refresh(token));
    } catch (error: unknown) {
      clearRefreshCookie(res, this.secureCookie);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @UseGuards(CsrfHeaderGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readRefreshCookie(req, this.secureCookie));
    clearRefreshCookie(res, this.secureCookie);
  }

  /** Cierra la sesión en todos los dispositivos. */
  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(@CurrentUser() user: AuthenticatedUser, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logoutEverywhere(user.id);
    clearRefreshCookie(res, this.secureCookie);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.auth.profile(user.id);
  }

  private respond(res: Response, session: IssuedSession): SessionResponse {
    // Las respuestas con tokens nunca se guardan en cachés intermedias ni del navegador.
    res.setHeader('Cache-Control', 'no-store');
    setRefreshCookie(res, this.secureCookie, session.refreshToken, session.refreshExpiresAt);
    // El refresh token NO va en el cuerpo: solo en la cookie.
    return { accessToken: session.accessToken, expiresIn: session.expiresIn, user: session.user };
  }
}
