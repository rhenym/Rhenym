# Rhenym: Nym Wallet для Android с чатом (неофициальный порт)

[English below](#rhenym-nym-wallet-for-android-with-a-chat-unofficial-port)

> **Это не официальное приложение Nym.** Порт сделан сообществом, он не связан с Nym Technologies SA и не одобрен ею. Аудита безопасности не было. Используйте на свой риск и начинайте с нового кошелька и маленькой суммы.

Основа: [`nymtech/nym`](https://github.com/nymtech/nym), коммит `053a6e54c18c2dbe81a3bb22889266f64bb425d2`, кошелёк версии 1.2.24.

## Чат Rhenym

Вкладка «Chat» открывает чат через микснет Nym. Доступ даёт любое из условий, проверка идёт в блокчейне основной сети:

| Условие | Сколько действует |
|---|---|
| Пробный период | 7 дней, один раз на сид-фразу |
| Делегировано от 100 NYM на любую ноду | пока NYM делегированы |
| Своя нода в бондинге от 100 NYM | пока нода в бондинге |
| Перевод 100 NYM на адрес разработчика | 30 дней за каждые 100 NYM: 200 — 60 дней, 300 — 90. Оплаченное в пробный период отсчитывается с его конца |

- Кто открывает чат по стейку, сначала соглашается не выводить его 30 дней. До этого срока кошелёк не выполнит вывод, после которого останется меньше 100 NYM. Исключение: нода, на которую делегировали, ушла из сети. Правило действует только в этом приложении, блокчейн его не знает.
- После вывода чат закрывается в течение полуминуты. Если вывели через другой кошелёк, это выяснится при следующей проверке, не позже чем через 7 дней.
- Адрес разработчика задаётся в `src-tauri/src/operations/chat.rs`, константа `DEVELOPER_ADDRESS`.
- Фраза и пароль у кошелька и чата одни. Кошелёк вычисляет из своей фразы отдельную фразу чата (`src-tauri/src/operations/chat_keys.rs`) и передаёт её при открытии. Обратно фразу кошелька из неё не получить, поэтому чат не может распоряжаться деньгами. У каждого аккаунта кошелька свой чат.
- Начало пробного периода хранится на телефоне и на серверах каталога имён (Nostr, вид 30078, метка `rhenym-trial`): подписанная запись без адреса кошелька и имени в чате. С той же фразой период продолжается, а не начинается заново. Если ответило меньше двух серверов, он не начинается.
- На Android после входа сразу открывается чат. Варианты оплаты и «Выйти» лежат в настройках кошелька и чата; «Выйти» в чате закрывает и кошелёк.
- Пока чат открыт только по пробному периоду, строка сети раз в 30 секунд на 10 секунд показывает, когда он закончится.
- О поступлении NYM сообщает `Coins.java`: баланс проверяют и кошелёк, и чат, звенит тот, кто заметил первым. Меньше 0,01 NYM не считается.
- «Список нод Nym» в делегировании берёт данные с api.nym.spectredao.net (`src/api/nodeList.ts`).
- Страница кошелька выполняет только свой код и ходит только по адресам из `csp` в `tauri.android.conf.json`. Новый адрес в `fetch` надо добавить и туда.
- Чаевые входят в тот же перевод разработчику, поэтому остаток меньше 100 NYM засчитывается в следующий месяц.
- Чат работает в отдельном процессе `:chat` со своим хранилищем. Выход из кошелька закрывает и чат, если в его настройках не включено «Открывать без входа в кошелёк».
- Перевод NYM готовится в чате, а подтверждается на экране кошелька (`src/components/Send/ChatPaymentModal.tsx`). Чат передаёт получателя и сумму файлом `pay.json` в закрытой папке приложения.
- Тема и язык общие: файл `look.json`, класс `app.rhenym.Look`. Переводы кошелька лежат в `src/i18n/lang/*.json`, ключ — английский текст из кода; чего там нет, показывается по-английски.
- Проверка идёт на телефоне пользователя, поэтому изменённая сборка может её обойти.
- Код чата переносится из проекта Rhenym: `node tools/to-wallet.mjs <путь к nym-wallet>`.

## Что проверено

| | Эмулятор Pixel 6, Android 14 (x86_64) | Ulefone Armor 27 (arm64) |
|---|---|---|
| Запуск | да | да |
| Создание и подтверждение фразы | да | не проверено |
| Вход по фразе, баланс в основной сети | да | не проверено |
| Вкладки Delegation, Bonding, Family; выход | да | не проверено |
| Отправка NYM в основной сети | не проверено | да (сборка r3) |
| Делегирование, бондинг | не проверено | не проверено |
| Сохранение кошелька и вход по паролю | не проверено | да (сборка r3) |

## Установка

Нужен Android 8.0 или новее и 64-битный процессор ARM. Если для версии опубликован APK, сверьте его SHA-256 с указанным в описании релиза.

Запишите фразу восстановления на бумаге: резервное копирование отключено, и при удалении приложения кошелёк с устройства стирается. Автоматических обновлений нет.

## Сборка

Нужны Rust (rustup), Node.js, pnpm, JDK 17+, Android SDK 36 и NDK 27.2.12479018, а также переменные `ANDROID_HOME`, `NDK_HOME` и `JAVA_HOME`. Команды выполняются в корне репозитория:

```bash
rustup target add aarch64-linux-android x86_64-linux-android
pnpm install && pnpm run build
cd nym-wallet
cp .env.sample .env
pnpm webpack:prod
pnpm exec tauri android build --apk --target aarch64 --split-per-abi
```

Для эмулятора укажите `--target x86_64`. Чтобы подписать APK, создайте свой ключ и файл `src-tauri/gen/android/keystore.properties` с полями `storeFile`, `keyAlias` и `password`. Ключ и этот файл исключены из git, не публикуйте их.

## Что изменено

- Точка входа вынесена в `lib.rs`; автообновление, меню и окно логов остались только в версии для компьютера.
- Файл кошелька и настройки лежат в закрытом каталоге приложения.
- TLS-сертификаты проверяются по встроенному списку корневых центров Mozilla.
- Одно окно вместо двух: при входе и выходе меняется страница.
- Нижняя навигация, окна и таблицы под узкий экран.
- Запрещены снимки экрана и резервное копирование данных приложения.
- Оформление, логотип и название Rhenym; пакет `app.rhenym.wallet` ставится рядом с прежним `community.nymwallet.android`.

---

# Rhenym: Nym Wallet for Android with a chat (unofficial port)

> **This is not an official Nym app.** It is a community port, not affiliated with or endorsed by Nym Technologies SA. It has had no security audit. Use it at your own risk, and start with a new wallet and a small amount.

Based on [`nymtech/nym`](https://github.com/nymtech/nym) at commit `053a6e54c18c2dbe81a3bb22889266f64bb425d2`, wallet version 1.2.24.

## Rhenym chat

The Chat tab opens a messenger over the Nym mixnet. Any one of these gives access, checked on mainnet: a 7-day trial, 100 NYM delegated or bonded, or 100 NYM sent to the developer for every 30 days (200 NYM for 60, and so on; what is paid during the trial starts when it ends). Opening the chat with a stake requires agreeing to keep it for 30 days; counted from the end of the trial if they agree during it; this app then refuses to withdraw it earlier, although the chain would allow it. The developer's address is `DEVELOPER_ADDRESS` in `src-tauri/src/operations/chat.rs`. The chat runs in its own process and never sees the wallet's mnemonic or password.

One recovery phrase and one password open both. The wallet derives a separate chat phrase from its own (`src-tauri/src/operations/chat_keys.rs`), so the chat can never control the money. The start of the trial is also kept as an anonymous signed record on the servers of the name directory, so reinstalling with the same phrase continues the trial. NYM transfers are prepared in the chat and confirmed on the wallet's own screen. The theme and the language (`src/i18n/lang/*.json`, keyed by the English text) are shared by both.

The wallet closes itself after 1, 5, 15 (default), 30 or 60 minutes in the background, or never; the choice is in Settings, General. It ends the wallet's process, so the recovery phrase leaves the memory (`AutoLock.kt`), while the chat stays connected in its own process. Settings are one screen for both parts: the Chat tab is drawn by the chat and opens even when access to the chat has ended, the other three belong to the wallet. Both activities share one task and bring themselves to the front. Transfer notes accept only ASCII. A profile can be deleted in Settings, General: the phrase is checked in Rust, the chat erases its part first, then the wallet file goes; the records of the trial and of the agreed stake stay. Families of nodes are a part of the Bonding page. The “?” on the Delegation page opens an illustrated explanation.

## What has been tested

| | Pixel 6 emulator, Android 14 (x86_64) | Ulefone Armor 27 (arm64) |
|---|---|---|
| Launch | yes | yes |
| Creating and confirming a mnemonic | yes | not tested |
| Mnemonic sign-in, mainnet balance | yes | not tested |
| Delegation, Bonding, Family tabs; sign-out | yes | not tested |
| Sending NYM on mainnet | not tested | yes (build r3) |
| Delegating, bonding | not tested | not tested |
| Saving a wallet and password sign-in | not tested | yes (build r3) |

## Installing

Requires Android 8.0 or later on a 64-bit ARM device. If an APK is published for a version, compare its SHA-256 with the one in the release notes.

Write your mnemonic down on paper: backups are disabled, and uninstalling the app erases the wallet from the device. There are no automatic updates.

## Building

You need Rust (rustup), Node.js, pnpm, JDK 17+, Android SDK 36 and NDK 27.2.12479018, with `ANDROID_HOME`, `NDK_HOME` and `JAVA_HOME` set. Run the commands from the Russian section above at the repository root; use `--target x86_64` for an emulator.

To sign the APK, create your own key and `src-tauri/gen/android/keystore.properties` with `storeFile`, `keyAlias` and `password`. Both are git-ignored; never publish them.

## What changed

- The entry point moved to `lib.rs`; the updater, menu and log window are desktop only.
- The wallet file and settings live in the app's private storage.
- TLS certificates are checked against a built-in copy of Mozilla's root list.
- One window instead of two: signing in or out loads another page.
- Bottom navigation, and dialogs and tables sized for narrow screens.
- Screenshots and app data backups are disabled.

Original licences and copyright notices are kept; see the repository's `LICENSES` folder.
