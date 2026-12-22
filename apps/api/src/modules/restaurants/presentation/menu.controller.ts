import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { menuItemSchema, uuidSchema, type MenuItemView } from '@qfb/contracts';
import { z } from 'zod';
import { CurrentUser, Public, Roles, type AuthenticatedUser } from '../../../shared/security/index.js';
import { MenuService } from '../application/menu.service.js';

const idParam = { schema: uuidSchema };
const slugParam = { schema: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80) };
type MenuItemBody = z.output<typeof menuItemSchema>;

/** Carta pública de un restaurante publicado. */
@Public()
@Controller('restaurants')
export class PublicMenuController {
  constructor(private readonly menu: MenuService) {}

  @Get(':slug/menu')
  menuOf(@Param('slug', slugParam) slug: string): Promise<MenuItemView[]> {
    return this.menu.publicMenu(slug);
  }
}

/** Gestión de la carta por el dueño. Cada operación verifica que el restaurante sea suyo. */
@Roles('RESTAURANT_OWNER', 'ADMIN')
@Controller('owner/restaurants/:id/menu')
export class OwnerMenuController {
  constructor(private readonly menu: MenuService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string): Promise<MenuItemView[]> {
    return this.menu.ownerMenu(user, id);
  }

  @Post()
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: menuItemSchema }) body: MenuItemBody,
  ): Promise<MenuItemView> {
    return this.menu.add(user, id, body);
  }

  @Put(':itemId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Param('itemId', idParam) itemId: string,
    @Body({ schema: menuItemSchema }) body: MenuItemBody,
  ): Promise<MenuItemView> {
    return this.menu.update(user, id, itemId, body);
  }

  @Delete(':itemId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Param('itemId', idParam) itemId: string,
  ): Promise<void> {
    return this.menu.remove(user, id, itemId);
  }
}
