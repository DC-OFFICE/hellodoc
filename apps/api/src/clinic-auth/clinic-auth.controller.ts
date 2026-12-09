import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CLINIC_SESSION_COOKIE } from '../auth/auth.constants.js';
import { clearCsrfCookie, clearSessionCookie, setSessionCookie } from '../auth/cookie.util.js';
import { CurrentSession, Public, Roles } from '../auth/decorators.js';
import type { AuthenticatedSession } from '../auth/session.service.js';
import { SessionService } from '../auth/session.service.js';
import { LoginDto } from '../platform-auth/dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ClinicAuthService } from './clinic-auth.service.js';

@Controller('clinic-auth')
export class ClinicAuthController {
  constructor(
    private readonly auth: ClinicAuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Throttle({ default: { limit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 10), ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(dto.email, dto.password, {
      ip: req.ip,
      userAgent: req.header('user-agent') ?? undefined,
    });
    setSessionCookie(res, 'clinic', result.token, result.expiresAt);
    return { user: result.user };
  }

  @Public()
  @Throttle({ default: { limit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 10), ttl: 60_000 } })
  @Post('mfa/verify')
  @HttpCode(200)
  async verifyMfa() {
    throw new BadRequestException('Two-factor authentication is disabled');
  }

  @Roles('clinic_manager', 'clinic_doctor', 'clinic_cashier', 'clinic_receptionist')
  @Post('mfa/enroll')
  enroll() {
    throw new BadRequestException('Two-factor authentication is disabled');
  }

  @Roles('clinic_manager', 'clinic_doctor', 'clinic_cashier', 'clinic_receptionist')
  @Post('mfa/confirm')
  confirm() {
    throw new BadRequestException('Two-factor authentication is disabled');
  }

  @Roles('clinic_manager', 'clinic_doctor', 'clinic_cashier', 'clinic_receptionist')
  @Post('mfa/disable')
  async disable() {
    return { ok: true, mfaDisabled: true };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[CLINIC_SESSION_COOKIE] as string | undefined;
    await this.sessions.revokeSession(token);
    clearSessionCookie(res, 'clinic');
    clearCsrfCookie(res);
    return { ok: true };
  }

  @Roles('clinic_manager', 'clinic_doctor', 'clinic_cashier', 'clinic_receptionist')
  @Get('me')
  me(@CurrentSession() session: AuthenticatedSession) {
    return this.auth.me(session);
  }

  @Roles('clinic_manager', 'clinic_doctor', 'clinic_cashier', 'clinic_receptionist')
  @Post('change-password')
  @HttpCode(200)
  changePassword(
    @CurrentSession() session: AuthenticatedSession,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(
      session.userId,
      session.activeTenantId,
      dto.currentPassword,
      dto.newPassword,
    );
  }
}
