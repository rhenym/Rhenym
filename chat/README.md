# Rhenym 0.35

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
- `src/voice.js` recording and playing voice messages, `src/asr.js` speech recognition on the device, `src/asr/` its engine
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

## What changed in 0.35 (protocol version 21)
- All members of a group need this version. Older versions no longer receive group messages: the group shows who has not updated yet. Personal chats keep working.
- Voice messages: up to five minutes, about 120 KB a minute (Opus). A recording travels as an ordinary file in parts; versions 0.34 and older show it as the document `voice.webm`.
- Recording lasts while the button is held, and the message is sent on release. Sliding to the bin deletes it. Sliding up locks it: the finger can be lifted, and the recording played back or turned into text.
- A voice message can be turned into text, and speech can be dictated: then only the text is sent. Recognition runs on the device (TinyASR). Ten languages: Russian, Ukrainian, English, Spanish, Italian, Portuguese, German, French, Arabic, Chinese. The text of someone's voice message stays on your device.
- The model for Russian, English and Ukrainian is inside the Android app and nothing is downloaded. For other languages, and in `Rhenym.html`, the app asks first, then downloads about 35 MB from huggingface.co directly, not through Nym, and checks the SHA-256. Hugging Face sees your IP.
- A voice is recognisable. The app says so before the first recording.

## What changed in 0.34 (protocol version 20)
- People who can be found by name are also put in one full list of the directory. The app downloads all of it and searches it itself. The downside: anyone can now easily download the list of everyone who can be found.
- After a poll ends, only the votes its creator has received by then are counted. If the creator was offline at that moment, late votes are accepted but marked.
- A message from a removed member that arrives after the removal is not shown, whatever time it carries.

## What changed in 0.33 (protocol version 20)
- When a person has moved to another node, the app asks for their new address through Nym, and only people who share a group with both of you. Versions 0.32 and older neither ask nor answer.
- The app no longer looks up other people in the directory on its own. It does so when you press “Send again”, or “Find members” in a large group that has lost all its neighbours.
- In a group of up to 50 people the members' apps compare message numbers and fingerprints with each other. If others do not have a message, or have a different one, it is marked. The text itself is not sent for this. Large groups pass messages on from phone to phone and compare them on the way. A message that came from its author directly and was not seen by others is marked too.
- When someone else deletes your message, a note stays in its place.
- Turning off “People can find me by name” is repeated for a week for the directory servers that did not confirm it, and the settings show how many are left.
- Programs among the files are marked, and the app asks before saving them. The type named by the sender is ignored.
- Someone who became an anchor member is announced in the chat, and the group settings list them all. Any member can still do this.
- Records and messages from a phone whose clock is up to 15 minutes fast are accepted. Older versions wait until the time comes.
- When a poll is closed, answers added too late are removed.

## What changed in 0.32 (protocol version 18)
- A message names its recipient, and the first message to a stranger carries a small amount of computational work. Messaging with versions 0.31 and older works as before.
- The name of a new group is computed from its creator's key, and the group's directory record is certified by the creator. Versions 0.31 and older do not find new groups by name but do accept invitations. Old groups keep working, but after an administrator is removed such a group gets a new name for search.
- A block in a large group is kept as a separate `b:` record. Records of former administrators are signed again by the creator's app: until the creator has updated and come online, newcomers may not see people who were admitted by an administrator removed since.
- An administrator of an open group appears in its directory record only if they turned on “People can find me by name” themselves.

## Known limitations
- Requests to the directory go directly, so relays see your IP. They see the name of a person only if that person is not in the full list. They see the name of a group only if it is not in the list of open groups. The messages themselves go through Nym.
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
- “Send again” and “Find members” download the full list of the directory from two random relays. The relays see your IP but not who you are looking for. Only people who can be found by name and already have the new version are in the list. If both of you changed nodes and share no groups, messages will not arrive until one of you presses the button or sends a new code. An anchor server downloads the list by itself.
- The right answers of a quiz arrive together with the question, so a modified app can show them before you vote.
- The directory servers no longer see which app a request comes from, but they do see your IP. The record of the free trial goes to the same servers, so they can tell that both came from one IP.
- There are about 430 billion names. Finding a key for one particular name would take a single powerful graphics card years, but it is possible. With important contacts, exchange QR codes or compare the safety code.
- The page runs only its own code, but it has to be able to connect to any address: people run Nym nodes on addresses that are not known in advance.
- The Android shell blocks screenshots only where the seed phrase is shown.
- Changing the node automatically helps when the node is at fault. If the other person is offline it does nothing, so there are at most four attempts until they appear.

---

# Rhenym 0.35 на русском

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
- `src/voice.js` запись и проигрывание голосовых, `src/asr.js` распознавание речи на устройстве, `src/asr/` его движок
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

## Что изменилось в 0.35 (версия протокола 21)
- Эта версия нужна всем участникам группы. Старые версии сообщений группы больше не получают, в группе видно, кто ещё не обновился. Личные чаты работают.
- Голосовые сообщения: до пяти минут, минута занимает около 120 КБ (Opus). Запись уходит частями, как обычный файл; версии 0.34 и старше показывают её документом `voice.webm`.
- Голосовое записывается, пока удерживают кнопку, и уходит, когда её отпустили. Сдвиг к корзине удаляет запись. Сдвиг вверх закрепляет её: можно убрать палец, прослушать запись или превратить её в текст.
- Голосовое можно превратить в текст, а сообщение надиктовать: тогда уходит только текст. Речь распознаётся на устройстве (TinyASR). Десять языков: русский, украинский, английский, испанский, итальянский, португальский, немецкий, французский, арабский, китайский. Расшифровка чужого голосового остаётся у вас.
- Модель для русского, английского и украинского вложена в приложение для Android, скачивать ничего не нужно. Для остальных языков и в `Rhenym.html` приложение сначала спросит, затем скачает около 35 МБ с huggingface.co напрямую, не через Nym, и сверит SHA-256. Hugging Face увидит ваш IP.
- Голос узнаваем. Приложение предупреждает об этом перед первой записью.

## Что изменилось в 0.34 (версия протокола 20)
- Кто включил «Меня можно найти», попадает и в общий список каталога. Приложение скачивает его целиком и ищет в нём само. Обратная сторона: список всех, кого можно найти, теперь легко скачать кому угодно.
- После завершения опроса считаются только голоса, которые успел получить создатель. Если в момент окончания он был не в сети, поздние голоса принимаются, но помечаются.
- Сообщение исключённого участника, пришедшее после исключения, не показывается, какое бы время в нём ни стояло.

## Что изменилось в 0.33 (версия протокола 20)
- Если собеседник сменил ноду, приложение спрашивает его новый адрес через Nym и только у тех, кто состоит в одной группе с вами обоими. Версии 0.32 и старше не спрашивают и не отвечают.
- Само приложение больше не ищет других людей в каталоге. Это происходит по кнопке «Отправить ещё раз» или «Найти участников» в большой группе, которая растеряла всех соседей.
- В группе до 50 человек приложения участников сверяют между собой номера и отпечатки сообщений. Если у других сообщения нет или оно отличается, рядом с ним появится пометка. Сам текст для этого не передаётся. В больших группах сообщения идут от телефона к телефону и сверяются по дороге. Сообщение, которое пришло прямо от автора и другим не показано, тоже помечается.
- Когда ваше сообщение удаляет кто-то другой, на его месте остаётся пометка.
- Если выключить «Меня можно найти», приложение неделю повторяет просьбу серверам каталога, которые её не подтвердили, и показывает в настройках, сколько их осталось.
- Программы среди файлов помечены, перед сохранением приложение переспрашивает. Тип, который назвал отправитель, не учитывается.
- О новом опорном участнике сообщается в чате, а все они перечислены в настройках группы. Стать им по-прежнему может любой участник.
- Записи и сообщения с телефона, чьи часы спешат до 15 минут, принимаются. Прежние версии ждут, пока это время наступит.
- При закрытии опроса варианты, добавленные слишком поздно, убираются.

## Что изменилось в 0.32 (версия протокола 18)
- В письме указан получатель, к первому письму незнакомцу приложена небольшая вычислительная работа. С версиями 0.31 и старше переписка идёт как раньше.
- Имя новой группы вычисляется из ключа создателя, запись группы в каталоге заверена им. Версии 0.31 и старше новые группы по имени не находят, приглашения принимают. Старые группы продолжают работать, но после снятия администратора такая группа получает новое имя для поиска.
- Блокировка в большой группе лежит отдельной записью `b:`. Записи бывших администраторов переподписывает приложение создателя: пока создатель не обновился и не появился в сети, новички могут не видеть людей, которых принял уже снятый администратор.
- Администратор открытой группы попадает в её запись в каталоге, только если сам включил «Меня можно найти».

## Известные ограничения
- Запросы к каталогу идут напрямую: реле видят IP. Имя человека они увидят, только если его нет в общем списке. Имя группы они увидят, только если её нет в списке открытых групп. Сами сообщения идут через Nym.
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
- По кнопке «Отправить ещё раз» или «Найти участников» приложение скачивает общий список каталога с двух случайных реле. Реле видят IP, но не того, кого вы ищете. Найдутся только те, кто включил «Меня можно найти» и уже обновился. Если вы с собеседником оба сменили ноды, а общих групп у вас нет, сообщения не дойдут, пока кто-то из вас не нажмёт кнопку или не пришлёт новый код. Опорный сервер скачивает список сам.
- Правильные ответы викторины приходят вместе с вопросом, поэтому изменённое приложение может показать их до голосования.
- Серверы каталога больше не видят, из какого приложения пришёл запрос, но видят IP. Запись о пробном периоде уходит на те же серверы, поэтому они могут понять, что оба запроса пришли с одного IP.
- Имён около 430 миллиардов. Подбор ключа под одно определённое имя займёт у одной мощной видеокарты годы, но он возможен. С важными людьми обменивайтесь QR-кодом или сверяйте код безопасности.
- Страница выполняет только свой код, но соединяться может с любым адресом: ноды Nym люди держат на адресах, которые заранее не известны.
- Оболочка для Android запрещает снимки экрана только там, где показана сид-фраза.
- Автосмена ноды помогает, когда виновата нода. Если собеседник не в сети, она ничего не даёт, поэтому попыток не больше четырёх, пока он не появится.
