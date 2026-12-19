import asyncio
import html
import json
import logging
import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime
from urllib.parse import urlencode

from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message, WebAppInfo
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN")
SHOP_URL = os.getenv("SHOP_URL", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://winowne.github.io/tg-playerok/")
DATABASE = os.getenv("DATABASE", "marketplace.sqlite3")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
ADMIN_USERNAMES = {"vinowne"}
ADMIN_IDS: set[int] = set()

router = Router()


class BalanceStates(StatesGroup):
    deposit_amount = State()
    withdraw_amount = State()
    withdraw_details = State()


class ProductStates(StatesGroup):
    nft_url = State()
    nft_photo = State()


class AdminBalanceStates(StatesGroup):
    target = State()
    amount = State()


class AdminBoughtNoticeStates(StatesGroup):
    recipient = State()


class SupportReplyStates(StatesGroup):
    message = State()


def db_init() -> None:
    with closing(sqlite3.connect(DATABASE)) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                telegram_id INTEGER PRIMARY KEY,
                username TEXT,
                first_name TEXT NOT NULL,
                balance REAL NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)
        connection.execute("""
            CREATE TABLE IF NOT EXISTS balance_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                telegram_id INTEGER NOT NULL,
                request_type TEXT NOT NULL,
                amount REAL NOT NULL,
                details TEXT,
                status TEXT NOT NULL DEFAULT 'new',
                created_at TEXT NOT NULL
            )
        """)
        connection.execute("""
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seller_id INTEGER NOT NULL,
                nft_url TEXT NOT NULL,
                photo_file_id TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                buyer_id INTEGER,
                created_at TEXT NOT NULL
            )
        """)
        connection.commit()


def register_user(message: Message) -> None:
    user = message.from_user
    with closing(sqlite3.connect(DATABASE)) as connection:
        connection.execute(
            """INSERT INTO users(telegram_id, username, first_name, created_at)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(telegram_id) DO UPDATE SET username=excluded.username,
               first_name=excluded.first_name""",
            (user.id, user.username, user.first_name, datetime.now().isoformat(timespec="seconds")),
        )
        connection.commit()


def get_user(telegram_id: int) -> tuple:
    with closing(sqlite3.connect(DATABASE)) as connection:
        return connection.execute(
            "SELECT telegram_id, username, first_name, balance, created_at FROM users WHERE telegram_id = ?",
            (telegram_id,),
        ).fetchone()


def find_user(query: str) -> tuple | None:
    query = query.strip().lstrip("@")
    with closing(sqlite3.connect(DATABASE)) as connection:
        if query.isdigit():
            return connection.execute(
                "SELECT telegram_id, username, first_name, balance FROM users WHERE telegram_id = ?", (int(query),)
            ).fetchone()
        return connection.execute(
            "SELECT telegram_id, username, first_name, balance FROM users WHERE lower(username) = lower(?)", (query,)
        ).fetchone()


def set_user_balance(telegram_id: int, amount: float) -> None:
    with closing(sqlite3.connect(DATABASE)) as connection:
        connection.execute("UPDATE users SET balance = ? WHERE telegram_id = ?", (amount, telegram_id))
        connection.commit()


def add_user_balance(telegram_id: int, amount: float) -> float:
    with closing(sqlite3.connect(DATABASE)) as connection:
        connection.execute("UPDATE users SET balance = balance + ? WHERE telegram_id = ?", (amount, telegram_id))
        connection.commit()
        row = connection.execute("SELECT balance FROM users WHERE telegram_id = ?", (telegram_id,)).fetchone()
        return row[0]


def list_users() -> list[tuple]:
    with closing(sqlite3.connect(DATABASE)) as connection:
        return connection.execute(
            "SELECT telegram_id, username, first_name, balance FROM users ORDER BY created_at DESC LIMIT 50"
        ).fetchall()


def create_product(seller_id: int, nft_url: str, photo_file_id: str | None = None) -> int:
    with closing(sqlite3.connect(DATABASE)) as connection:
        cursor = connection.execute(
            "INSERT INTO products(seller_id, nft_url, photo_file_id, created_at) VALUES (?, ?, ?, ?)",
            (seller_id, nft_url, photo_file_id, datetime.now().isoformat(timespec="seconds")),
        )
        connection.commit()
        return cursor.lastrowid


def get_product(product_id: int) -> tuple | None:
    with closing(sqlite3.connect(DATABASE)) as connection:
        return connection.execute(
            "SELECT id, seller_id, nft_url, photo_file_id, status, buyer_id FROM products WHERE id = ?",
            (product_id,),
        ).fetchone()


def pending_products() -> list[tuple]:
    with closing(sqlite3.connect(DATABASE)) as connection:
        return connection.execute(
            "SELECT id, seller_id, nft_url, photo_file_id FROM products WHERE status = 'pending' ORDER BY id DESC LIMIT 30"
        ).fetchall()


def complete_product(product_id: int, buyer_id: int) -> bool:
    with closing(sqlite3.connect(DATABASE)) as connection:
        cursor = connection.execute(
            "UPDATE products SET status = 'sold', buyer_id = ? WHERE id = ? AND status = 'pending'",
            (buyer_id, product_id),
        )
        connection.commit()
        return cursor.rowcount == 1


def create_request(telegram_id: int, request_type: str, amount: float, details: str = "") -> None:
    with closing(sqlite3.connect(DATABASE)) as connection:
        connection.execute(
            "INSERT INTO balance_requests(telegram_id, request_type, amount, details, created_at) VALUES (?, ?, ?, ?, ?)",
            (telegram_id, request_type, amount, details, datetime.now().isoformat(timespec="seconds")),
        )
        connection.commit()


def admin_chat_ids() -> list[int]:
    with closing(sqlite3.connect(DATABASE)) as connection:
        rows = connection.execute(
            "SELECT telegram_id FROM users WHERE lower(username) IN ('vinowne', 'vinowne_bot')"
        ).fetchall()
    return list({row[0] for row in rows} | ADMIN_IDS)


def is_admin(user_id: int, username: str | None) -> bool:
    return user_id in ADMIN_IDS or (username or "").casefold() in ADMIN_USERNAMES


def support_reply_keyboard(user_id: int) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="✍️ Ответить пользователю", callback_data=f"support_reply:{user_id}")]
    ])


def webapp_url_for(user=None) -> str:
    """Pass the Telegram identity as a fallback when WebApp initData is unavailable."""
    if user is None:
        return WEBAPP_URL
    params = {"v": "3"}
    if user.username:
        params["u"] = user.username
    if user.first_name:
        params["n"] = user.first_name
    separator = "&" if "?" in WEBAPP_URL else "?"
    return f"{WEBAPP_URL}{separator}{urlencode(params)}"


def main_menu(show_admin: bool = False, user=None) -> InlineKeyboardMarkup:
    keyboard = [
        [InlineKeyboardButton(text="▣ Каталог", callback_data="catalog"),
         InlineKeyboardButton(text="◎ Профиль", callback_data="profile")],
        [InlineKeyboardButton(text="ϟ Услуги", callback_data="services"),
         InlineKeyboardButton(text="⚒ Инструменты", callback_data="tools")],
        [InlineKeyboardButton(text="⊕ Сайт", web_app=WebAppInfo(url=webapp_url_for(user))),
         InlineKeyboardButton(text="✣ Заказ под себя", callback_data="custom_order")],
        [InlineKeyboardButton(text="✉ Почты", callback_data="mailboxes"),
         InlineKeyboardButton(text="◯ Поддержка", callback_data="support_menu")],
    ]
    if show_admin:
        keyboard.append([InlineKeyboardButton(text="🛠 Админ-панель", callback_data="open_admin")])
    return InlineKeyboardMarkup(inline_keyboard=keyboard)


def back_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="⬅️ В главное меню", callback_data="main_menu")]
    ])


def balance_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="➕ Пополнить баланс", callback_data="deposit")],
        [InlineKeyboardButton(text="💸 Вывести", callback_data="withdraw")],
        [InlineKeyboardButton(text="⬅️ Назад", callback_data="profile")],
    ])


def admin_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="👥 Пользователи", callback_data="admin_users")],
        [InlineKeyboardButton(text="🖼 NFT-заявки", callback_data="admin_products")],
        [InlineKeyboardButton(text="➕ Добавить пользователю средств", callback_data="admin_add_funds")],
        [InlineKeyboardButton(text="📩 Уведомить о покупке", callback_data="admin_bought_notice")],
        [InlineKeyboardButton(text="📋 Все команды", callback_data="commands")],
        [InlineKeyboardButton(text="⬅️ Главное меню", callback_data="main_menu")],
    ])


def commands_text(is_admin_user: bool) -> str:
    text = (
        "📋 <b>Команды бота</b>\n\n"
        "/start — открыть главное меню\n"
        "/komands — показать список команд\n"
        "/workpass — вход администратора\n"
        "Каталог → Добавить NFT — создать заявку на товар"
    )
    if is_admin_user:
        text += (
            "\n\n🛠 <b>Команды администратора</b>\n"
            "/admin — открыть панель администратора\n"
            "/users — список пользователей\n"
            "/products — NFT-заявки\n"
            "/addfunds @username сумма — добавить средства\n"
            "/setbalance @username сумма — изменить баланс\n"
            "/say @username текст — отправить сообщение площадки\n"
            "/bought @username — отправить уведомление о покупке\n"
            "/deal ID @username — отметить сделку и сообщить покупателю"
        )
    return text


@router.message(F.text == "/komands")
async def show_commands(message: Message) -> None:
    await message.answer(commands_text(is_admin(message.from_user.id, message.from_user.username)))


@router.message(F.text == "/admin")
async def open_admin_panel(message: Message) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        await message.answer("Эта команда доступна только администратору.")
        return
    await message.answer("🛠 <b>Панель администратора</b>", reply_markup=admin_menu())


@router.message(CommandStart())
async def start(message: Message, state: FSMContext) -> None:
    await state.clear()
    register_user(message)
    await message.answer(
        f"Привет, <b>{message.from_user.first_name}</b>! 👋\n\n"
        "Добро пожаловать на торговую площадку. Выбери нужный раздел ниже:",
        reply_markup=main_menu(is_admin(message.from_user.id, message.from_user.username), message.from_user),
    )


@router.message(F.web_app_data)
async def support_web_app_message(message: Message, bot: Bot) -> None:
    """Receive Mini App support messages and seller applications."""
    try:
        payload = json.loads(message.web_app_data.data)
    except (TypeError, json.JSONDecodeError):
        return
    payload_type = payload.get("type")
    if payload_type not in {"support_message", "sell_request"}:
        return
    if payload_type == "sell_request":
        title = str(payload.get("title", "")).strip()
        description = str(payload.get("description", "")).strip()
        if not title or len(title) > 160 or len(description) > 2000:
            await message.answer("Заявка некорректна. Проверьте название и описание товара.")
            return
        text = (
            "🛍 <b>Заявка на размещение товара</b>\n\n"
            f"Название: {html.escape(title)}\n"
            f"Описание: {html.escape(description or 'не указано')}"
        )
    else:
        text = str(payload.get("text", "")).strip()
        if not text or len(text) > 4000:
            await message.answer("Сообщение пустое или слишком длинное. Максимум — 4000 символов.")
            return
    register_user(message)
    user = message.from_user
    username = f"@{user.username}" if user.username else "без username"
    admin_text = (
        ("📩 <b>Новое сообщение в поддержку</b>\n\n" if payload_type == "support_message" else "")
        + f"От: {html.escape(user.full_name)} ({html.escape(username)})\n"
        + f"ID: <code>{user.id}</code>\n\n"
        + html.escape(text)
    )
    sent = False
    for admin_id in admin_chat_ids():
        try:
            await bot.send_message(admin_id, admin_text, reply_markup=support_reply_keyboard(user.id))
            sent = True
        except Exception:
            logging.exception("Не удалось отправить сообщение поддержки администратору %s", admin_id)
    if sent:
        confirmation = "Сообщение отправлено в поддержку." if payload_type == "support_message" else "Заявка на продажу отправлена администратору."
        await message.answer(f"✅ {confirmation}")
    else:
        await message.answer("Не удалось отправить сообщение. Откройте бота через /start и попробуйте ещё раз.")


@router.callback_query(F.data.startswith("support_reply:"))
async def support_reply_start(callback: CallbackQuery, state: FSMContext) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    user_id = callback.data.split(":", 1)[1]
    if not user_id.isdigit():
        await callback.answer("Некорректный пользователь", show_alert=True)
        return
    await state.update_data(support_user_id=int(user_id))
    await state.set_state(SupportReplyStates.message)
    await callback.message.answer("Введите ответ пользователю одним сообщением:")
    await callback.answer()


@router.message(SupportReplyStates.message)
async def support_reply_send(message: Message, state: FSMContext, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        await state.clear()
        return
    text = (message.text or "").strip()
    if not text:
        await message.answer("Ответ должен содержать текст.")
        return
    data = await state.get_data()
    try:
        await bot.send_message(data["support_user_id"], f"💬 <b>Ответ поддержки:</b>\n\n{html.escape(text)}")
    except Exception:
        await message.answer("Не удалось отправить ответ. Возможно, пользователь заблокировал бота.")
        await state.clear()
        return
    await state.clear()
    await message.answer("✅ Ответ отправлен пользователю.", reply_markup=admin_menu())


@router.callback_query(F.data == "open_admin")
async def open_admin_from_menu(callback: CallbackQuery) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.message.edit_text("🛠 <b>Панель администратора</b>", reply_markup=admin_menu())
    await callback.answer()


@router.message(F.text == "/workpass")
async def workpass(message: Message, state: FSMContext) -> None:
    if is_admin(message.from_user.id, message.from_user.username):
        await message.answer("✅ У вас постоянный доступ администратора.", reply_markup=admin_menu())
        return
    if not ADMIN_PASSWORD:
        await message.answer("Админ-доступ отключён: задайте ADMIN_PASSWORD в .env.")
        return
    await state.set_state(AdminStates.password)
    await message.answer("Введите пароль администратора:")


class AdminStates(StatesGroup):
    password = State()


@router.message(AdminStates.password)
async def check_admin_password(message: Message, state: FSMContext) -> None:
    if is_admin(message.from_user.id, message.from_user.username):
        await state.clear()
        await message.answer("✅ У вас постоянный доступ администратора.")
        return
    if (message.text or "") != ADMIN_PASSWORD:
        await state.clear()
        await message.answer("Неверный пароль.")
        return
    ADMIN_IDS.add(message.from_user.id)
    await state.clear()
    await message.answer(
        "✅ Админ-режим включён.\n"
        "Команды:\n/users — последние пользователи\n"
        "/setbalance @username сумма — задать баланс\n"
        "/say @username текст — отправить сообщение площадки\n"
        "/products — новые NFT-товары\n"
        "/deal ID_ТОВАРА @ПОКУПАТЕЛЬ — отметить сделку",
        reply_markup=admin_menu(),
    )


@router.message(F.text == "/users")
async def admin_users(message: Message) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    users = list_users()
    if not users:
        await message.answer("Пользователей пока нет.")
        return
    lines = ["👥 <b>Последние пользователи</b>"]
    for user_id, username, first_name, balance_amount in users:
        label = f"@{username}" if username else first_name
        lines.append(f"{label} — <code>{user_id}</code> — {balance_amount:.2f} ₽")
    await message.answer("\n".join(lines))


@router.callback_query(F.data == "admin_users")
async def admin_users_button(callback: CallbackQuery) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    users = list_users()
    if not users:
        await callback.message.answer("Пользователей пока нет.")
    else:
        lines = ["👥 <b>Последние пользователи</b>"]
        for user_id, username, first_name, balance_amount in users:
            label = f"@{username}" if username else first_name
            lines.append(f"{label} — <code>{user_id}</code> — {balance_amount:.2f} ₽")
        await callback.message.answer("\n".join(lines), reply_markup=admin_menu())
    await callback.answer()


@router.callback_query(F.data == "admin_add_funds")
async def admin_add_funds_start(callback: CallbackQuery, state: FSMContext) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await state.set_state(AdminBalanceStates.target)
    await callback.message.answer("Введите username пользователя, например <code>@username</code>:")
    await callback.answer()


@router.message(AdminBalanceStates.target)
async def admin_add_funds_target(message: Message, state: FSMContext) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        await state.clear()
        return
    user = find_user(message.text or "")
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start. Введите username ещё раз:")
        return
    await state.update_data(target_id=user[0], target_name=user[2], target_username=user[1], old_balance=user[3])
    await state.set_state(AdminBalanceStates.amount)
    await message.answer(
        f"Пользователь: {user[2]} (@{user[1] or 'без username'}), баланс {user[3]:.2f} ₽.\n"
        "Введите сумму для начисления:"
    )


@router.message(AdminBalanceStates.amount)
async def admin_add_funds_amount(message: Message, state: FSMContext) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        await state.clear()
        return
    try:
        amount = float((message.text or "").replace(",", "."))
        if amount <= 0 or amount > 1_000_000_000:
            raise ValueError
    except ValueError:
        await message.answer("Введите сумму больше 0 и не больше 1 000 000 000 ₽:")
        return
    data = await state.get_data()
    new_balance = add_user_balance(data["target_id"], amount)
    await state.clear()
    await message.answer(
        f"✅ Начислено {amount:.2f} ₽ пользователю {data['target_name']} (@{data['target_username'] or 'без username'}).\n"
        f"Новый баланс: <b>{new_balance:.2f} ₽</b>",
        reply_markup=admin_menu(),
    )


@router.message(F.text.startswith("/addfunds"))
async def admin_add_funds_command(message: Message) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    parts = (message.text or "").split()
    if len(parts) != 3:
        await message.answer("Формат: <code>/addfunds @username сумма</code>")
        return
    user = find_user(parts[1])
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start.")
        return
    try:
        amount = float(parts[2].replace(",", "."))
        if amount <= 0 or amount > 1_000_000_000:
            raise ValueError
    except ValueError:
        await message.answer("Введите сумму больше 0 и не больше 1 000 000 000 ₽.")
        return
    new_balance = add_user_balance(user[0], amount)
    await message.answer(f"Начислено {amount:.2f} ₽. Баланс {user[2]} теперь {new_balance:.2f} ₽.")


@router.callback_query(F.data == "admin_bought_notice")
async def admin_bought_notice_start(callback: CallbackQuery, state: FSMContext) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await state.set_state(AdminBoughtNoticeStates.recipient)
    await callback.message.answer("Кому отправить? Введите username, например <code>@username</code>:")
    await callback.answer()


@router.message(AdminBoughtNoticeStates.recipient)
async def admin_bought_notice_send(message: Message, state: FSMContext, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        await state.clear()
        return
    user = find_user(message.text or "")
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start. Введите username ещё раз:")
        return
    try:
        await bot.send_message(user[0], "Отлично, ваш товар купили!")
    except Exception:
        await message.answer("Не получилось отправить сообщение. Возможно, пользователь заблокировал бота.")
        await state.clear()
        return
    await state.clear()
    await message.answer(f"✅ Сообщение отправлено пользователю @{user[1] or user[2]}.", reply_markup=admin_menu())


@router.message(F.text.startswith("/bought"))
async def admin_bought_notice_command(message: Message, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    parts = (message.text or "").split()
    if len(parts) != 2:
        await message.answer("Формат: <code>/bought @username</code>")
        return
    user = find_user(parts[1])
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start.")
        return
    try:
        await bot.send_message(user[0], "Отлично, ваш товар купили!")
    except Exception:
        await message.answer("Не получилось отправить сообщение. Возможно, пользователь заблокировал бота.")
        return
    await message.answer(f"✅ Сообщение отправлено пользователю @{user[1] or user[2]}.")


@router.message(F.text.startswith("/setbalance"))
async def admin_set_balance(message: Message) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    parts = (message.text or "").split()
    if len(parts) != 3:
        await message.answer("Формат: <code>/setbalance @username сумма</code>")
        return
    user = find_user(parts[1])
    try:
        amount = float(parts[2].replace(",", "."))
        if amount < 0 or amount > 1_000_000_000:
            raise ValueError
    except ValueError:
        await message.answer("Укажите корректную сумму от 0 до 1 000 000 000.")
        return
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start.")
        return
    set_user_balance(user[0], amount)
    await message.answer(f"Баланс {user[2]} (@{user[1] or 'без username'}) установлен: <b>{amount:.2f} ₽</b>.")


@router.message(F.text.startswith("/say"))
async def admin_say(message: Message, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    parts = (message.text or "").split(maxsplit=2)
    if len(parts) < 3:
        await message.answer("Формат: <code>/say @username текст сообщения</code>")
        return
    user = find_user(parts[1])
    if not user:
        await message.answer("Пользователь не найден. Он должен сначала запустить бота через /start.")
        return
    try:
        await bot.send_message(user[0], f"📣 <b>Сообщение площадки:</b>\n\n{parts[2]}")
    except Exception:
        await message.answer("Не удалось доставить сообщение. Возможно, пользователь заблокировал бота.")
        return
    await message.answer(f"Сообщение площадки отправлено пользователю {user[2]}.")


@router.message(F.text == "/products")
async def admin_products(message: Message, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    products = pending_products()
    if not products:
        await message.answer("Новых NFT-товаров пока нет.")
        return
    for product_id, seller_id, nft_url, photo_file_id in products:
        caption = f"🧾 <b>Товар №{product_id}</b>\nПродавец: <code>{seller_id}</code>\n{nft_url}"
        if photo_file_id:
            await bot.send_photo(message.chat.id, photo_file_id, caption=caption)
        else:
            await message.answer(caption)


@router.callback_query(F.data == "admin_products")
async def admin_products_button(callback: CallbackQuery, bot: Bot) -> None:
    if not is_admin(callback.from_user.id, callback.from_user.username):
        await callback.answer("Нет доступа", show_alert=True)
        return
    products = pending_products()
    if not products:
        await callback.message.answer("Новых NFT-товаров пока нет.", reply_markup=admin_menu())
    else:
        for product_id, seller_id, nft_url, photo_file_id in products:
            caption = f"🧾 <b>Товар №{product_id}</b>\nПродавец: <code>{seller_id}</code>\n{nft_url}"
            if photo_file_id:
                await bot.send_photo(callback.message.chat.id, photo_file_id, caption=caption)
            else:
                await callback.message.answer(caption)
        await callback.message.answer("Используйте /deal ID @username, чтобы отметить продажу.", reply_markup=admin_menu())
    await callback.answer()


@router.callback_query(F.data == "commands")
async def commands_button(callback: CallbackQuery) -> None:
    await callback.message.answer(commands_text(is_admin(callback.from_user.id, callback.from_user.username)))
    await callback.answer()


@router.message(F.text.startswith("/deal"))
async def admin_deal(message: Message, bot: Bot) -> None:
    if not is_admin(message.from_user.id, message.from_user.username):
        return
    parts = (message.text or "").split()
    if len(parts) != 3 or not parts[1].isdigit():
        await message.answer("Формат: <code>/deal ID_ТОВАРА @username_покупателя</code>")
        return
    product = get_product(int(parts[1]))
    buyer = find_user(parts[2])
    if not product:
        await message.answer("Товар с таким ID не найден.")
        return
    if product[4] != "pending":
        await message.answer("Этот товар уже отмечен как проданный.")
        return
    if not buyer:
        await message.answer("Покупатель не найден. Он должен сначала запустить бота через /start.")
        return
    if buyer[0] == product[1]:
        await message.answer("Продавец не может быть покупателем этого товара.")
        return
    if not complete_product(product[0], buyer[0]):
        await message.answer("Не удалось завершить сделку: товар уже обработан.")
        return
    notification = (
        f"✅ <b>Сделка по NFT завершена</b>\n\n"
        f"Покупатель: @{buyer[1]}\nСсылка на NFT: {product[2]}\n\n"
        "Продавец, отправьте NFT покупателю вручную и подтвердите передачу."
    )
    try:
        await bot.send_message(product[1], notification)
        await bot.send_message(
            buyer[0],
            f"✅ Сделка по товару №{product[0]} оформлена. Продавец получил уведомление и должен отправить вам NFT.\n{product[2]}",
        )
    except Exception:
        await message.answer("Сделка отмечена, но не удалось уведомить одного из участников. Проверьте, что оба запускали бота.")
        return
    await message.answer(f"Сделка по товару №{product[0]} отмечена, продавец и покупатель уведомлены.")


@router.callback_query(F.data == "sell_nft")
async def sell_nft_start(callback: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(ProductStates.nft_url)
    await callback.message.edit_text("🔗 Пришлите ссылку на страницу NFT (например, с маркетплейса):")
    await callback.answer()


@router.message(ProductStates.nft_url)
async def sell_nft_url(message: Message, state: FSMContext) -> None:
    nft_url = (message.text or "").strip()
    if not re.fullmatch(r"https?://[^\s]+", nft_url, flags=re.IGNORECASE):
        await message.answer("Нужна полная ссылка, начинающаяся с https:// или http://. Попробуйте ещё раз.")
        return
    await state.update_data(nft_url=nft_url)
    await state.set_state(ProductStates.nft_photo)
    await message.answer("Теперь отправьте картинку NFT как фото. Если картинки нет — отправьте /skip.")


@router.message(ProductStates.nft_photo, F.photo)
async def sell_nft_photo(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    product_id = create_product(message.from_user.id, data["nft_url"], message.photo[-1].file_id)
    await state.clear()
    await message.answer(f"✅ NFT добавлен на проверку. Номер товара: <b>{product_id}</b>.", reply_markup=main_menu())


@router.message(ProductStates.nft_photo, F.text == "/skip")
async def sell_nft_no_photo(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    product_id = create_product(message.from_user.id, data["nft_url"])
    await state.clear()
    await message.answer(
        f"✅ Ссылка на NFT добавлена на проверку. Номер товара: <b>{product_id}</b>. Картинку можно добавить позже администратору.",
        reply_markup=main_menu(),
    )


@router.callback_query(F.data == "main_menu")
async def show_main_menu(callback: CallbackQuery) -> None:
    await callback.message.edit_text("Главное меню торговой площадки:", reply_markup=main_menu())
    await callback.answer()


@router.callback_query(F.data == "profile")
async def profile(callback: CallbackQuery) -> None:
    user = get_user(callback.from_user.id)
    balance = user[3] if user else 0
    username = f"@{user[1]}" if user and user[1] else "не указан"
    text = (
        "👤 <b>Профиль</b>\n\n"
        f"Имя: {user[2] if user else callback.from_user.first_name}\n"
        f"Username: {username}\n"
        f"ID: <code>{callback.from_user.id}</code>\n"
        f"Баланс: <b>{balance:.2f} ₽</b>"
    )
    keyboard = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="💳 Баланс", callback_data="balance")],
        [InlineKeyboardButton(text="⬅️ В главное меню", callback_data="main_menu")],
    ])
    await callback.message.edit_text(text, reply_markup=keyboard)
    await callback.answer()


@router.callback_query(F.data == "balance")
async def balance(callback: CallbackQuery) -> None:
    user = get_user(callback.from_user.id)
    amount = user[3] if user else 0
    await callback.message.edit_text(f"💳 <b>Баланс</b>\n\nТекущий баланс: <b>{amount:.2f} ₽</b>", reply_markup=balance_menu())
    await callback.answer()


@router.callback_query(F.data == "catalog")
async def catalog(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "🛍 <b>Каталог</b>\n\nЗдесь можно разместить ссылку на свой NFT. Товары проверяются администратором.",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="➕ Добавить NFT", callback_data="sell_nft")],
            [InlineKeyboardButton(text="⬅️ В главное меню", callback_data="main_menu")],
        ]),
    )
    await callback.answer()


@router.callback_query(F.data == "services")
async def services_menu(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "ϟ <b>Услуги</b>\n\nВыберите нужную услугу или напишите администратору.",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="Заказ под себя", callback_data="custom_order")],
            [InlineKeyboardButton(text="Поддержка", callback_data="support_menu")],
            [InlineKeyboardButton(text="⬅️ Главное меню", callback_data="main_menu")],
        ]),
    )
    await callback.answer()


@router.callback_query(F.data == "tools")
async def tools_menu(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "⚒ <b>Инструменты</b>\n\nПолезные инструменты площадки появятся здесь.",
        reply_markup=back_menu(),
    )
    await callback.answer()


@router.callback_query(F.data == "custom_order")
async def custom_order(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "✣ <b>Заказ под себя</b>\n\nОпишите, что нужно найти или сделать, и отправьте сообщение администратору в поддержку.",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="◯ Написать в поддержку", callback_data="support_menu")],
            [InlineKeyboardButton(text="⬅️ Главное меню", callback_data="main_menu")],
        ]),
    )
    await callback.answer()


@router.callback_query(F.data == "mailboxes")
async def mailboxes_menu(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "✉ <b>Почты</b>\n\nРаздел с почтовыми аккаунтами пока находится в разработке.",
        reply_markup=back_menu(),
    )
    await callback.answer()


@router.callback_query(F.data == "support_menu")
async def support_menu(callback: CallbackQuery) -> None:
    await callback.message.edit_text(
        "◯ <b>Поддержка</b>\n\nНапишите администратору, если нужна помощь с заказом или площадкой.",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="⬅️ Главное меню", callback_data="main_menu")],
        ]),
    )
    await callback.answer()


@router.callback_query(F.data == "deposit")
async def deposit_start(callback: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(BalanceStates.deposit_amount)
    await callback.message.edit_text("➕ Введите сумму пополнения в рублях (например: <code>500</code>):")
    await callback.answer()


@router.message(BalanceStates.deposit_amount)
async def deposit_amount(message: Message, state: FSMContext) -> None:
    try:
        amount = float(message.text.replace(",", "."))
        if amount <= 0 or amount > 1_000_000:
            raise ValueError
    except (ValueError, AttributeError):
        await message.answer("Введите корректную сумму от 1 до 1 000 000 рублей.")
        return
    create_request(message.from_user.id, "deposit", amount)
    await state.clear()
    await message.answer(
        f"✅ Заявка на пополнение <b>{amount:.2f} ₽</b> создана.\nАдминистратор свяжется с вами для оплаты.",
        reply_markup=main_menu(),
    )


@router.callback_query(F.data == "withdraw")
async def withdraw_start(callback: CallbackQuery, state: FSMContext) -> None:
    user = get_user(callback.from_user.id)
    balance_amount = user[3] if user else 0
    if balance_amount <= 0:
        await callback.answer("На балансе недостаточно средств", show_alert=True)
        return
    await state.set_state(BalanceStates.withdraw_amount)
    await callback.message.edit_text(f"💸 Введите сумму вывода. Доступно: <b>{balance_amount:.2f} ₽</b>")
    await callback.answer()


@router.message(BalanceStates.withdraw_amount)
async def withdraw_amount(message: Message, state: FSMContext) -> None:
    try:
        amount = float(message.text.replace(",", "."))
        user = get_user(message.from_user.id)
        if amount <= 0 or not user or amount > user[3]:
            raise ValueError
    except (ValueError, AttributeError):
        await message.answer("Введите сумму, не превышающую ваш текущий баланс.")
        return
    await state.update_data(amount=amount)
    await state.set_state(BalanceStates.withdraw_details)
    await message.answer("Введите реквизиты для получения выплаты (номер карты/кошелька):")


@router.message(BalanceStates.withdraw_details)
async def withdraw_details(message: Message, state: FSMContext) -> None:
    details = (message.text or "").strip()
    if len(details) < 4:
        await message.answer("Реквизиты слишком короткие. Попробуйте ещё раз.")
        return
    data = await state.get_data()
    create_request(message.from_user.id, "withdraw", data["amount"], details)
    await state.clear()
    await message.answer("✅ Заявка на вывод создана. Она будет обработана администратором.", reply_markup=main_menu())


async def main() -> None:
    if not TOKEN:
        raise RuntimeError("Не найден BOT_TOKEN. Создайте файл .env и добавьте токен бота.")
    logging.basicConfig(level=logging.INFO)
    db_init()
    bot = Bot(token=TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dispatcher = Dispatcher(storage=MemoryStorage())
    dispatcher.include_router(router)
    await dispatcher.start_polling(bot)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, SystemExit):
        pass
