import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthUser, CurrentUser, Public } from '../common/decorators/auth.decorators';
import { AuthService, Session } from './auth.service';
import { AuthResponseDto, ChangePasswordDto, LoginDto, RegisterDto, SessionDto } from './dto/auth.dto';
import { LoginThrottlerGuard } from './login-throttler.guard';
import { clearRefreshCookie, REFRESH_COOKIE, setRefreshCookie } from './refresh-cookie';
import { DeviceInfo } from './refresh-token.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @ApiCreatedResponse({ type: AuthResponseDto })
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    return this.respondWithSession(res, await this.auth.register(dto, deviceOf(req)));
  }

  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthResponseDto })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    return this.respondWithSession(res, await this.auth.login(dto, deviceOf(req)));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOkResponse({ type: AuthResponseDto })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    return this.respondWithSession(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE], deviceOf(req)));
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiCookieAuth(REFRESH_COOKIE)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    clearRefreshCookie(res, this.config);
  }

  @ApiBearerAuth()
  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(@CurrentUser() actor: AuthUser, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logoutAll(actor.id);
    clearRefreshCookie(res, this.config);
  }

  @ApiBearerAuth()
  @Get('sessions')
  @ApiOkResponse({ type: [SessionDto] })
  listSessions(@CurrentUser() actor: AuthUser, @Req() req: Request): Promise<SessionDto[]> {
    return this.auth.listSessions(actor.id, req.cookies?.[REFRESH_COOKIE]);
  }

  @ApiBearerAuth()
  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const { wasCurrent } = await this.auth.revokeSession(actor.id, id, req.cookies?.[REFRESH_COOKIE]);
    if (wasCurrent) clearRefreshCookie(res, this.config);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentUser() actor: AuthUser, @Body() dto: ChangePasswordDto, @Req() req: Request): Promise<void> {
    await this.auth.changePassword(actor.id, req.cookies?.[REFRESH_COOKIE], dto);
  }

  private respondWithSession(res: Response, session: Session): AuthResponseDto {
    setRefreshCookie(res, this.config, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }
}

function deviceOf(req: Request): DeviceInfo {
  const agent = req.headers['user-agent'];
  return { userAgent: agent ? agent.slice(0, 300) : null, ip: req.ip ?? null };
}
