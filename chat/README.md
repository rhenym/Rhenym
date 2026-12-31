# Rhenym 0.32

[На русском ниже](#rhenym-032-на-русском)

A prototype messenger over the Nym mixnet. It has had no independent security audit.

## Contents
- `src/crypto.js` keys from BIP39, the name, the contact card, encryption
- `src/hero.js` 8-bit characters computed from the key
- `src/net.js` the Nym SDK and the name directory (Nostr relays)
- `src/core.js` contacts, delivery, retries, backups
- `src/mesh.js` the mesh of large groups (neighbours, relaying, reconciliation), `src/big.js` its link to the chat
- `src/store.js` paged storage of the message history, `src/anchor.js` and `server/` the anchor member for a server (`bash server/pack.sh` builds `dist/rhenym-anchor.sh`)
- `src/files.js`, `src/polls.js` documents and polls
- `src/app.js`, `src/index.html` the interface
- `android/` the Android shell (one Java file, no third-party libraries)

## Build
    npm ci                    # exactly the package versions recorded in package-lock.json
    node build.mjs            # dist/Rhenym.html and dist/index.html
    ANDROID_HOME=... RHENYM_KS=password ./build-apk.sh

On the first build the script creates its own signing key, `android/rhenym.keystore`. An APK signed with a different key
does not install over the old one: save a backup of your chats first, then uninstall the previous version.

## Languages

`src/lang/keys.txt` holds the Russian strings from the code, next to the files `en`, `es`, `de`, `fr`, `ar`, `zh`; all of them match line by line. Add a new string to all seven files. Wrap people's own words in `raw()` so that the translation leaves them alone.

## Tests
    npx esbuild test/crypto.mjs --bundle --platform=node --format=esm --outfile=/tmp/c.mjs && node /tmp/c.mjs
    node test/resend.cjs      # changing nodes, address, themes, pictures
    node test/mesh-sim.mjs n=1000 on=.2 anchors=1   # a model of a mesh with a thousand members
    node test/v17.cjs         # a mesh in five real chat windows
    node test/e2e2.cjs        # needs Playwright; the Nym network is simulated in the test

## Where the name comes from
scrypt(public key + variant number) gives two syllable words and two digits, for example `dirir-jadug-50`.
The app recomputes the name of every person it finds, so someone else's name cannot simply be taken.

## What changed in 0.32 (protocol version 18)
- A message names its recipient, and the first message to a stranger carries a small amount of computational work. Messaging with versions 0.31 and older works as before.
- The name of a new group is computed from its creator's key, and the group's directory record is certified by the creator. Versions 0.31 and older do not find new groups by name but do accept invitations. Old groups keep working, but after an administrator is removed such a group gets a new name for search.
- A block in a large group is kept as a separate `b:` record. Records of former administrators are signed again by the creator's app: until the creator has updated and come online, newcomers may not see people who were admitted by an administrator removed since.
- An administrator of an open group appears in its directory record only if they turned on “People can find me by name” themselves.

## Known limitations
- Requests to the directory and the relays go directly: they see your IP and the name you search for. The messages themselves travel through Nym.
- The Nym entry point sees your IP too.
- If the seed phrase leaks, messages intercepted earlier can be decrypted (there is no full forward secrecy).
- One account works on one device at a time.
- There are no calls.
- A group of up to 100 people: a message is sent to each member separately, and only the creator changes the membership.
- The list of nodes and families is taken directly from the Nym API; with automatic choice the app connects to 8 nodes to measure them, and they see your IP.
- Only the entry node can be pinned. The Nym SDK picks the middle nodes at random for every packet.
- Deleting “for both” and “for everyone” is carried out by the other person's app. Versions older than 0.10 do not understand it, and it does not affect a screenshot or a copy of the history.
- The message rate limit in a group is kept by the sender's app: versions older than 0.10 and modified builds ignore it.
- Signing in without a password: the key is stored next to the data and only the phone's lock protects it. This is turned off on a page opened from disk: in Chromium such pages share one storage, and someone else's html file could read the key. In that case the password can be guessed offline, so choose a long one and keep Rhenym in a separate browser profile.
- The directory relays see your IP and the other person's key when the app looks up their new address. Since 0.32 the app itself asks one random relay, and only if you can be found yourself.
- The Android shell blocks screenshots only where the seed phrase is shown.
- Changing the node automatically helps when the node is at fault. If the other person is offline it does nothing, so there are at most four attempts until they appear.

---

# Rhenym 0.32 на русском

[In English above](#rhenym-032)

Прототип чата через микснет Nym. Независимого аудита безопасности не было.

## Состав
- `src/crypto.js` ключи из BIP39, имя, карточка контакта, шифрование
- `src/hero.js` 8-битные персонажи, вычисляются из ключа
- `src/net.js` Nym SDK и каталог имён (реле Nostr)
- `src/core.js` контакты, доставка, повторы, копии
- `src/mesh.js` сетка больших групп (соседи, рассылка, сверка), `src/big.js` её связь с чатом
- `src/store.js` хранение переписки страницами, `src/anchor.js` и `server/` опорный участник для сервера (`bash server/pack.sh` собирает `dist/rhenym-anchor.sh`)
- `src/files.js`, `src/polls.js` документы и опросы
- `src/app.js`, `src/index.html` интерфейс
- `android/` оболочка для Android (один файл Java, без сторонних библиотек)

## Сборка
    npm ci                    # ровно те версии пакетов, что записаны в package-lock.json
    node build.mjs            # dist/Rhenym.html и dist/index.html
    ANDROID_HOME=... RHENYM_KS=пароль ./build-apk.sh

При первой сборке скрипт создаст свой ключ подписи `android/rhenym.keystore`. APK с другим ключом
не встанет поверх старого: сначала сохраните копию чатов и удалите прежнюю версию.

## Языки

`src/lang/keys.txt` — русские строки из кода, рядом файлы `en`, `es`, `de`, `fr`, `ar`, `zh`; все совпадают построчно. Новую строку добавьте во все семь файлов. Слова самих людей заворачивайте в `raw()`, чтобы перевод их не тронул.

## Тесты
    npx esbuild test/crypto.mjs --bundle --platform=node --format=esm --outfile=/tmp/c.mjs && node /tmp/c.mjs
    node test/resend.cjs      # смена нод, адрес, темы, картинки
    node test/mesh-sim.mjs n=1000 on=.2 anchors=1   # модель сетки на тысячу участников
    node test/v17.cjs         # сетка в пяти настоящих окнах чата
    node test/e2e2.cjs        # нужен Playwright, сеть Nym в тесте имитируется

## Как получается имя
scrypt(открытый ключ + номер варианта) даёт два слога-слова и две цифры, например `dirir-jadug-50`.
Приложение пересчитывает имя для каждого найденного человека, поэтому чужое имя просто так не занять.

## Что изменилось в 0.32 (версия протокола 18)
- В письме указан получатель, к первому письму незнакомцу приложена небольшая вычислительная работа. С версиями 0.31 и старше переписка идёт как раньше.
- Имя новой группы вычисляется из ключа создателя, запись группы в каталоге заверена им. Версии 0.31 и старше новые группы по имени не находят, приглашения принимают. Старые группы продолжают работать, но после снятия администратора такая группа получает новое имя для поиска.
- Блокировка в большой группе лежит отдельной записью `b:`. Записи бывших администраторов переподписывает приложение создателя: пока создатель не обновился и не появился в сети, новички могут не видеть людей, которых принял уже снятый администратор.
- Администратор открытой группы попадает в её запись в каталоге, только если сам включил «Меня можно найти».

## Известные ограничения
- Запросы к каталогу и реле идут напрямую: они видят IP и искомое имя. Сами сообщения идут через Nym.
- Точка входа в Nym тоже видит IP.
- Если сид-фраза утекла, перехваченные ранее сообщения можно расшифровать (нет полной прямой секретности).
- Один аккаунт одновременно на одном устройстве.
- Звонков нет.
- Группа до 100 человек: сообщение уходит каждому участнику отдельно, состав меняет только создатель.
- Список нод и семейств берётся из Nym API напрямую, при автовыборе приложение подключается к 8 нодам для замера: они видят IP.
- Закрепить можно только входную ноду. Средние узлы Nym SDK выбирает случайно для каждого пакета.
- Удаление «у обоих» и «у всех» выполняет приложение собеседника. Версии старше 0.10 его не понимают, а скриншот или копию истории оно не затронет.
- Частоту сообщений в группе соблюдает приложение отправителя: версии старше 0.10 и изменённые сборки её не учитывают.
- Вход без пароля: ключ хранится рядом с данными, защищает только блокировка телефона. На странице, открытой с диска, он выключен: в Chromium такие страницы делят одно хранилище, и чужой html-файл прочитал бы ключ. Пароль в этом случае можно подбирать, поэтому берите длинный и держите Rhenym в отдельном профиле браузера.
- Реле каталога видят IP и ключ собеседника, когда приложение ищет его новый адрес. С 0.32 само приложение спрашивает одно случайное реле и только если вас самих можно найти.
- Оболочка для Android запрещает снимки экрана только там, где показана сид-фраза.
- Автосмена ноды помогает, когда виновата нода. Если собеседник не в сети, она ничего не даёт, поэтому попыток не больше четырёх, пока он не появится.
