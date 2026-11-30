const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const cookieParser = require("cookie-parser");
const { sign } = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret";

const { router } = require("../src/routes");
const { CreateAlunoService } = require("../src/services/aluno/CreateAlunoService");
const { DetailAlunoService } = require("../src/services/aluno/DetailAlunoService");
const { AuthService } = require("../src/services/auth/AuthService");
const { CreateAulaService } = require("../src/services/aula/CreateAulaService");
const { ListAulasService } = require("../src/services/aula/ListAulasService");
const { ListAulasDisponiveisService } = require("../src/services/aula/ListAulasDisponiveisService");

const calls = [];
const stubs = [
    [CreateAlunoService, async (data) => {
        calls.push(["createAluno", data]);
        return { id: "aluno-1", nome: data.nome, email: data.email, role: "ALUNO" };
    }],
    [DetailAlunoService, async (id) => {
        calls.push(["detailAluno", id]);
        return { id, nome: "Aluno", email: "aluno@example.com", role: "ALUNO" };
    }],
    [AuthService, async (data) => {
        calls.push(["auth", data]);
        return { id: "prof-1", email: data.email, role: "PROFESSOR", token: "fake-token" };
    }],
    [CreateAulaService, async (data) => {
        calls.push(["createAula", data]);
        return { id: "aula-1", titulo: data.titulo, professorId: data.professorId };
    }],
    [ListAulasService, async (id) => {
        calls.push(["listAulas", id]);
        return [{ id: "aula-1", titulo: "Aula do professor" }];
    }],
    [ListAulasDisponiveisService, async () => {
        calls.push(["listAulasDisponiveis"]);
        return [{ id: "aula-publica", titulo: "Aula disponível" }];
    }],
];

let server;
let baseUrl;

before(async () => {
    for (const [service, execute] of stubs) {
        service.prototype.execute = execute;
    }

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use("/v1", router);

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/v1`;
});

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});

function professorCookie(role = "PROFESSOR") {
    const token = sign({ role }, process.env.JWT_SECRET, {
        subject: "prof-123",
        expiresIn: "1h",
    });
    return `token=${token}`;
}

async function call(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, options);
    const text = await response.text();
    const body = text ? JSON.parse(text) : undefined;
    return { response, body };
}

test("GET /test returns the health response", async () => {
    const { response, body } = await call("/test");

    assert.equal(response.status, 200);
    assert.deepEqual(body, { ok: true });
});

test("POST /cadastro forwards registration data and returns 201", async () => {
    const payload = {
        nome: "Ana",
        email: "ana@example.com",
        senha: "senha-segura",
        confirmeSenha: "senha-segura",
    };
    const { response, body } = await call("/cadastro", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(body, {
        id: "aluno-1",
        nome: payload.nome,
        email: payload.email,
        role: "ALUNO",
    });
    assert.deepEqual(calls.at(-1), ["createAluno", payload]);
});

test("POST /login sets the authentication cookie and omits the token from JSON", async () => {
    const { response, body } = await call("/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "prof@example.com", senha: "senha" }),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(body, {
        id: "prof-1",
        email: "prof@example.com",
        role: "PROFESSOR",
    });
    assert.match(response.headers.get("set-cookie"), /token=fake-token/);
    assert.match(response.headers.get("set-cookie"), /HttpOnly/i);
});

test("POST /logout clears the authentication cookie", async () => {
    const { response, body } = await call("/logout", { method: "POST" });

    assert.equal(response.status, 200);
    assert.deepEqual(body, { success: true });
    assert.match(response.headers.get("set-cookie"), /token=/);
});

test("GET /me rejects unauthenticated requests and returns the signed-in user", async () => {
    const unauthorized = await call("/me");
    assert.equal(unauthorized.response.status, 401);

    const invalidToken = await call("/me", {
        headers: { cookie: "token=invalid-token" },
    });
    assert.equal(invalidToken.response.status, 401);

    const { response, body } = await call("/me", {
        headers: { cookie: professorCookie("ALUNO") },
    });
    assert.equal(response.status, 200);
    assert.equal(body.id, "prof-123");
    assert.deepEqual(calls.at(-1), ["detailAluno", "prof-123"]);
});

test("GET /aulas requires an authenticated professor", async () => {
    const unauthorized = await call("/aulas");
    assert.equal(unauthorized.response.status, 401);

    const forbidden = await call("/aulas", {
        headers: { cookie: professorCookie("ALUNO") },
    });
    assert.equal(forbidden.response.status, 403);
    assert.deepEqual(forbidden.body, {
        error: "Apenas professores podem acessar este recurso",
    });

    const allowed = await call("/aulas", {
        headers: { cookie: professorCookie() },
    });
    assert.equal(allowed.response.status, 200);
    assert.deepEqual(allowed.body, [{ id: "aula-1", titulo: "Aula do professor" }]);
    assert.deepEqual(calls.at(-1), ["listAulas", "prof-123"]);
});

test("POST /aulas creates a lesson for the authenticated professor only", async () => {
    const payload = { titulo: "Aula", descricao: "Descrição", conteudo: "Conteúdo" };
    const { response, body } = await call("/aulas", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            cookie: professorCookie(),
        },
        body: JSON.stringify(payload),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(body, { id: "aula-1", titulo: "Aula", professorId: "prof-123" });
    assert.deepEqual(calls.at(-1), [
        "createAula",
        { ...payload, professorId: "prof-123" },
    ]);
});

test("GET /aulas/disponiveis requires authentication but allows students", async () => {
    const unauthorized = await call("/aulas/disponiveis");
    assert.equal(unauthorized.response.status, 401);

    const { response, body } = await call("/aulas/disponiveis", {
        headers: { cookie: professorCookie("ALUNO") },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(body, [{ id: "aula-publica", titulo: "Aula disponível" }]);
    assert.deepEqual(calls.at(-1), ["listAulasDisponiveis"]);
});
