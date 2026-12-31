# Rhenym: Nym Wallet for Android with a chat (unofficial port)

[На русском ниже](#rhenym-nym-wallet-для-android-с-чатом-неофициальный-порт)

> **This is not an official Nym app.** It is a community port, not affiliated with or endorsed by Nym Technologies SA. It has had no security audit. Use it at your own risk, and start with a new wallet and a small amount.

Based on [`nymtech/nym`](https://github.com/nymtech/nym) at commit `053a6e54c18c2dbe81a3bb22889266f64bb425d2`, wallet version 1.2.24.

## Rhenym chat

The Chat tab opens a messenger over the Nym mixnet. Any one of these gives access, checked on mainnet:

| Condition | How long it lasts |
|---|---|
| Trial | 7 days, once per seed phrase |
| At least 100 NYM delegated to any node | while the NYM stay delegated |
| Your own node bonded with at least 100 NYM | while the node stays bonded |
| 100 NYM sent to the developer's address | 30 days for every 100 NYM: 200 give 60 days, 300 give 90. What is paid during the trial starts when it ends |

- Opening the chat with a stake requires agreeing to keep it for 30 days, counted from the end of the trial if you agree during it. Until then the wallet refuses a withdrawal that would leave less than 100 NYM. The exception is a delegation to a node that has left the network. The rule exists only in this app; the blockchain does not know it.
- After a withdrawal the chat closes within half a minute. If the stake was withdrawn with another wallet, the next check finds out, within 7 days at most.
- A payment to the developer is an ordinary transfer: anyone can see on the blockchain which addresses have paid. The app says so before the payment.
- The time left does not depend on the phone's clock being moved back (`Pass.java`).
- The developer's address is the constant `DEVELOPER_ADDRESS` in `src-tauri/src/operations/chat.rs`.
- One recovery phrase and one password open both the wallet and the chat. The wallet derives a separate chat phrase from its own (`src-tauri/src/operations/chat_keys.rs`) and passes it on opening. The wallet's phrase cannot be recovered from it, so the chat cannot control the money. Every wallet account has its own chat.
- The start of the trial is kept on the phone and on the servers of the name directory (Nostr, kind 30078, tag `rhenym-trial`): a signed record without the wallet address or the chat name. With the same phrase the trial continues instead of starting again. If fewer than two servers answer, it does not start.
- On Android the chat opens right after signing in. Payment options and “Sign out” are in the settings of the wallet and of the chat; signing out in the chat closes the wallet too.
- While the chat is open only because of the trial, every 30 seconds the network line shows for 10 seconds when the trial ends.
- Incoming NYM are reported by `Coins.java`: both the wallet and the chat check the balance, and whichever notices first makes the sound. Less than 0.01 NYM is ignored. The request goes straight to `api.nymtech.net` every 45 seconds while the app is open and every 3 minutes in the background; that server sees your IP and your address.
- The “Nym node list” in delegation takes its data from api.nym.spectredao.net (`src/api/nodeList.ts`). The name and number of the chosen node are checked with Nym's own directory: if they differ, the node cannot be selected.
- The wallet page runs only its own code and contacts only the addresses in `csp` in `tauri.android.conf.json`. A new address used in `fetch` must be added there too.
- Tips are part of the same transfer to the developer, so a remainder of less than 100 NYM counts towards the next month.
- The chat runs in its own process, `:chat`, with its own storage, and the wallet never passes its mnemonic or password to it. Android gives both processes the same user, though: whoever takes over the chat's whole process, and not just its page, can read the wallet file, which is encrypted with the password. Signing out of the wallet closes the chat too, unless “Open without signing in to the wallet” is turned on in the chat's settings.
- NYM transfers are prepared in the chat and confirmed on the wallet's own screen (`src/components/Send/ChatPaymentModal.tsx`). The chat passes the recipient and the amount in the file `pay.json` in the app's private folder. Transfer notes accept only ASCII.
- The theme and the language are shared: the file `look.json`, the class `app.rhenym.Look`. The wallet's translations are in `src/i18n/lang/*.json`, keyed by the English text from the code; whatever is missing there is shown in English.
- The wallet closes itself after 1, 5, 15 (default), 30 or 60 minutes in the background, or never; the choice is in Settings, General. It ends the wallet's process, so the recovery phrase leaves the memory (`AutoLock.kt`), while the chat stays connected in its own process. Until then the phone keeps what is needed to come back without a password, encrypted with a key from its keystore.
- “Fingerprint when coming back” in Settings, General, is off by default. When it is on and the app was out of sight for more than a minute, or was closed, the wallet asks for the fingerprint or the screen lock of the phone (`Gate.kt`). From Android 11 the keystore gives out the kept sign-in only after that, once each time; before Android 11 only the window asks. A PIN, pattern or password is always enough instead of the fingerprint, so whoever knows it can open the wallet. Without a screen lock the switch is not available. Transfers inside an open wallet are not confirmed again, and the chat opens without the fingerprint.
- Settings are one screen for both parts: the Chat tab is drawn by the chat and opens even when access to the chat has ended, the other three belong to the wallet. Both activities share one task and bring themselves to the front.
- A profile can be deleted in Settings, General: the phrase is checked in Rust, the chat erases its part first, then the wallet file goes. The phrase counts for ten minutes: if the chat takes longer, it has to be typed again. The chats of all accounts are erased, and the app says what it could not erase. The chat names of the other accounts stay in the directory, because only their own phrases can remove them; the records of the trial and of the agreed stake stay.
- Families of nodes are a part of the Bonding page. The “?” on the Delegation page opens an illustrated explanation.
- The check runs on the user's phone, so a modified build can bypass it.
- The chat code is brought over from the Rhenym project: `node tools/to-wallet.mjs <path to nym-wallet>`.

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

Requires Android 8.0 or later on a 64-bit ARM device. If an APK is published for a version, compare its SHA-256 with the one published next to it.

Write your mnemonic down on paper: backups are disabled, and uninstalling the app erases the wallet from the device. There are no automatic updates.

## Build

You need Rust (rustup), Node.js, pnpm, JDK 17+, Android SDK 36 and NDK 27.2.12479018, with the variables `ANDROID_HOME`, `NDK_HOME` and `JAVA_HOME` set. Run the commands at the repository root:

```bash
rustup target add aarch64-linux-android x86_64-linux-android
pnpm install && pnpm run build
cd nym-wallet
cp .env.sample .env
pnpm webpack:prod
pnpm exec tauri android build --apk --target aarch64 --split-per-abi
```

Use `--target x86_64` for an emulator. To sign the APK, create your own key and the file `src-tauri/gen/android/keystore.properties` with the fields `storeFile`, `keyAlias` and `password`. The key and this file are excluded from git; never publish them.

## What changed

- The entry point moved to `lib.rs`; the updater, menu and log window are desktop only.
- The wallet file and settings live in the app's private storage.
- TLS certificates are checked against a built-in copy of Mozilla's root list.
- One window instead of two: signing in or out loads another page.
- Bottom navigation, and dialogs and tables sized for narrow screens.
- Screenshots and app data backups are disabled.
- Rhenym design, logo and name; the package `app.rhenym.wallet` installs next to the earlier `community.nymwallet.android`.

Original licences and copyright notices are kept; see the repository's `LICENSES` folder.

---

# Rhenym: Nym Wallet для Android с чатом (неофициальный порт)

[In English above](#rhenym-nym-wallet-for-android-with-a-chat-unofficial-port)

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

- Кто открывает чат по стейку, сначала соглашается не выводить его 30 дней; если согласился во время пробного периода, срок идёт с его конца. До этого срока кошелёк не выполнит вывод, после которого останется меньше 100 NYM. Исключение: нода, на которую делегировали, ушла из сети. Правило действует только в этом приложении, блокчейн его не знает.
- После вывода чат закрывается в течение полуминуты. Если вывели через другой кошелёк, это выяснится при следующей проверке, не позже чем через 7 дней.
- Оплата разработчику это обычный перевод: в блокчейне видно, какие адреса платили. Приложение говорит об этом перед оплатой.
- Перевод часов телефона назад оставшееся время не продлевает (`Pass.java`).
- Адрес разработчика задаётся в `src-tauri/src/operations/chat.rs`, константа `DEVELOPER_ADDRESS`.
- Фраза и пароль у кошелька и чата одни. Кошелёк вычисляет из своей фразы отдельную фразу чата (`src-tauri/src/operations/chat_keys.rs`) и передаёт её при открытии. Обратно фразу кошелька из неё не получить, поэтому чат не может распоряжаться деньгами. У каждого аккаунта кошелька свой чат.
- Начало пробного периода хранится на телефоне и на серверах каталога имён (Nostr, вид 30078, метка `rhenym-trial`): подписанная запись без адреса кошелька и имени в чате. С той же фразой период продолжается, а не начинается заново. Если ответило меньше двух серверов, он не начинается.
- На Android после входа сразу открывается чат. Варианты оплаты и «Выйти» лежат в настройках кошелька и чата; «Выйти» в чате закрывает и кошелёк.
- Пока чат открыт только по пробному периоду, строка сети раз в 30 секунд на 10 секунд показывает, когда он закончится.
- О поступлении NYM сообщает `Coins.java`: баланс проверяют и кошелёк, и чат, звенит тот, кто заметил первым. Меньше 0,01 NYM не считается. Запрос идёт напрямую на `api.nymtech.net`: раз в 45 секунд, пока приложение открыто, и раз в 3 минуты в фоне. Этот сервер видит IP и ваш адрес.
- «Список нод Nym» в делегировании берёт данные с api.nym.spectredao.net (`src/api/nodeList.ts`). Название и номер выбранной ноды сверяются с каталогом Nym: если они расходятся, выбрать ноду нельзя.
- Страница кошелька выполняет только свой код и ходит только по адресам из `csp` в `tauri.android.conf.json`. Новый адрес в `fetch` надо добавить и туда.
- Чаевые входят в тот же перевод разработчику, поэтому остаток меньше 100 NYM засчитывается в следующий месяц.
- Чат работает в отдельном процессе `:chat` со своим хранилищем, свою фразу и пароль кошелёк ему не передаёт. Но для Android это один пользователь: тот, кто захватит весь процесс чата, а не только его страницу, сможет прочитать файл кошелька, зашифрованный паролем. Выход из кошелька закрывает и чат, если в его настройках не включено «Открывать без входа в кошелёк».
- Перевод NYM готовится в чате, а подтверждается на экране кошелька (`src/components/Send/ChatPaymentModal.tsx`). Чат передаёт получателя и сумму файлом `pay.json` в закрытой папке приложения. В примечании к переводу допустимы только знаки ASCII.
- Тема и язык общие: файл `look.json`, класс `app.rhenym.Look`. Переводы кошелька лежат в `src/i18n/lang/*.json`, ключ — английский текст из кода; чего там нет, показывается по-английски.
- Кошелёк закрывается сам через 1, 5, 15 (по умолчанию), 30 или 60 минут в фоне либо никогда; выбор в настройках, раздел «Общие». Завершается процесс кошелька, поэтому фраза уходит из памяти (`AutoLock.kt`), а чат остаётся на связи в своём процессе. До этого телефон хранит то, что нужно для возвращения без пароля, под ключом из своего хранилища ключей.
- «Отпечаток при возвращении» в настройках, раздел «Общие», по умолчанию выключен. Если он включён и приложения не было на экране дольше минуты или его закрыли, кошелёк спросит отпечаток или блокировку экрана телефона (`Gate.kt`). С Android 11 хранилище ключей выдаёт сохранённый вход только после этого, каждый раз заново; до Android 11 спрашивает только окно. Вместо отпечатка всегда подходит PIN, графический ключ или пароль телефона, поэтому тот, кто его знает, кошелёк откроет. Без блокировки экрана переключатель недоступен. Переводы внутри открытого кошелька отдельно не подтверждаются, чат открывается без отпечатка.
- Настройки общие для обеих частей: вкладку «Чат» рисует чат, она открывается и после окончания доступа к нему, остальные три относятся к кошельку. Оба экрана работают в одной задаче Android и сами выходят на передний план.
- Профиль можно удалить в настройках, раздел «Общие»: фразу проверяет Rust, сначала свою часть стирает чат, затем удаляется файл кошелька. Введённая фраза действует десять минут: если чат не успел, её надо ввести снова. Стираются чаты всех аккаунтов, и приложение говорит, что стереть не вышло. Имена других аккаунтов остаются в каталоге: убрать их можно только их собственными фразами; записи о пробном периоде и о согласии по стейку остаются.
- Семейства нод входят в страницу бондинга. Знак «?» на странице делегирования открывает объяснение с картинками.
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

Нужен Android 8.0 или новее и 64-битный процессор ARM. Если для версии опубликован APK, сверьте его SHA-256 с опубликованным рядом.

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

Исходные лицензии и указания авторских прав сохранены, см. папку `LICENSES` в репозитории.
