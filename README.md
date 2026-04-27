# Codie sandbox runner (Piston + API gateway)

Önálló, VPS-re tehető **kódfuttató sandbox**: a [Piston](https://github.com/engineer-man/piston) motor futtatja a nem megbízható kódot izolált környezetben. Ezen a repón egy **vékony HTTP gateway** van API-kulccsal, ami a Codia (vagy bármilyen kliens) felé egyszerűsített választ ad.

**Támogatott nyelvek** (alapértelmezett aliasok): Python, JavaScript, C#, C++, PHP. További Piston-csomagok telepíthetők ugyanígy.

## Követelmények a VPS-en

- Linux (amd64), Docker + Docker Compose plugin
- Piston hivatalos elvárásai: **privileged** konténer, cgroup beállítások — részletek: [engineer-man/piston](https://github.com/engineer-man/piston)
- Legalább **2 GB RAM** ajánlott a fordítók + futtatók miatt

## Gyors indítás

1. Másold a `.env.example` fájlt `.env` néven, és állíts be erős, véletlenszerű `SANDBOX_API_KEY` értéket.

2. Indítsd a stack-et:

```bash
docker compose up -d --build
```

3. **Telepítsd a futtatókat** a Piston konténerben (egyszer, vagy amikor új nyelvet adsz hozzá):

```bash
chmod +x scripts/install-runtimes.sh
./scripts/install-runtimes.sh
```

4. Teszt:

```bash
curl -sS http://127.0.0.1:8080/health
curl -sS http://127.0.0.1:8080/v1/runtimes -H "Authorization: Bearer YOUR_KEY" | head

curl -sS http://127.0.0.1:8080/v1/run \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"language":"python","code":"print(40+2)"}'
```

## Környezeti változók

| Változó | Kötelező | Leírás |
|--------|----------|--------|
| `SANDBOX_API_KEY` | erősen ajánlott | Minden védett útvonalhoz (`/v1/*`, `/api/v2/piston/*`): `Authorization: Bearer …` vagy `X-Sandbox-Key` |
| `PISTON_URL` | nem | Belső Piston API, alapértelmezés: `http://piston:2000` |
| `PORT` | nem | Gateway port konténerben, alapértelmezés: `8080` |
| `RUN_TIMEOUT_MS` | nem | Piston `run_timeout`, alapértelmezés: `10000` |
| `COMPILE_TIMEOUT_MS` | nem | Piston `compile_timeout`, alapértelmezés: `10000` |

## Publikálás a világ felé

- Csak a **8080**-as (vagy reverse proxy mögött a HTTPS) gateway-t tedd ki; a **2000**-es Piston portot ne expose-old közvetlenül.
- Használj Nginx / Caddy-t TLS-sel, és opcionálisan IP-szűrést vagy VPN-t.

## Codia összekötés

### Mi használja ma a Piston-t a Codiában?

A `codeRunner` + `pistonRunner` alapján **élesben** ezek mennek a `PISTON_API_URL`-re (ha be van állítva):

| Funkció | Codia futtatás | Piston / sandbox |
|--------|----------------|------------------|
| **C#** (`executeCode`, csharp/cs) | Alapból **Piston** (`USE_PISTON_FOR_CSHARP` nem `false`) | Igen — `execute` + `Program.cs` |
| **PHP** többfájl | Elsődlegesen **PHP WASM**; ha az nem indul (pl. `fs-ext` hiba), **fallback Piston** több fájllal | Igen — `execute` + fájllista |
| **Python** | **Pyodide** (WASM), nem a Piston API | A sandbox telepíthet Python-t, de a Codia **nem** irányítja oda a diák Python futtatást |
| **JavaScript** | **`new Function`** a szerveren, nem Piston | Ugyanígy: sandbox tud JS-t, a Codia IDE **nem** küldi Pistonra |
| **C++** | A `pistonRunner`-ben van alias, de az `executeCode` **nem** ad át cpp nyelvet Pistonnak | Csak akkor releváns, ha később bővíted a futtatót |

**Összegzés:** a VPS sandbox **teljes mértékben kiegészíti** a Codiát a **C#** és a **PHP (WASM fallback)** Piston-útvonalaira ugyanazzal az HTTP szerződéssel (`/api/v2/piston/execute`, opcionálisan `PISTON_API_KEY`). A **Python/JS tanulói futtatás** továbbra is a Codia saját (Pyodide / `new Function`) logikája — ez nem a sandbox „hiánya”, hanem szándékos architektúra; ha mindent Pistonra akarsz, az külön fejlesztés a `codeRunner`-ben.

A Codia `pistonRunner` így építi az URL-t: `PISTON_API_URL` + `/execute` illetve + `/runtimes`. Az EMKC-nál a bázis: `https://emkc.org/api/v2/piston`.

Állítsd a **gateway nyilvános** címére ugyanezt az útvonal-prefixet (a gateway továbbít a konténeren belüli Piston felé):

```env
PISTON_API_URL=https://sandbox.example.com/api/v2/piston
```

A kérés így a `POST …/api/v2/piston/execute` és `GET …/api/v2/piston/runtimes` végpontokra megy — ezeket a gateway **proxyként** továbbítja a Piston natív `/api/v2/execute` és `/api/v2/runtimes` címére.

**API kulcs:** a gateway `SANDBOX_API_KEY` beállításakor a Codiában add meg ugyanazt **Bearer** tokenként:

```env
PISTON_API_URL=https://sandbox.example.com/api/v2/piston
PISTON_API_KEY=ugyanaz-mint-a-SANDBOX_API_KEY
```

1. **Melegített hálózat:** a gateway csak VPN / belső IP felől érhető el, és `.env`-ben hagyd üresen a `SANDBOX_API_KEY`-t (a gateway figyelmeztetést ír; **ne** tedd ki így a nyilvános internetre).
2. **C++ verzió:** ha a Codiából C++-t Pistonon futtatnád, állítsd a `PISTON_CPP_VERSION` értékét (saját Pistonon gyakran `*`).

Új integrációkhoz egyszerűbb lehet a gateway saját végpontja: `POST /v1/run` (lásd `gateway/src/piston.ts`).

## GitHub új repo

```bash
cd codie-sandbox-runner
git init
git add .
git commit -m "Initial sandbox runner (Piston + gateway)"
gh repo create codie-sandbox-runner --private --source=. --push
```

(`gh` nélkül: hozz létre üres repót a GitHubon, majd `git remote add origin …` és `git push -u origin main`.)

## Licenc

A gateway kód MIT. A Piston a saját licencével fut.
