const assert = require("node:assert/strict");
const { test } = require("node:test");
const { compare, hash } = require("bcryptjs");
const { verify } = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret";

const prismaClient = require("../src/prisma").default;
const { AuthService } = require("../src/services/auth/AuthService");
const { CreateAlunoService } = require("../src/services/aluno/CreateAlunoService");
const { DetailAlunoService } = require("../src/services/aluno/DetailAlunoService");
const { CreateAulaService } = require("../src/services/aula/CreateAulaService");
const { ListAulasService } = require("../src/services/aula/ListAulasService");
const { ListAulasDisponiveisService } = require("../src/services/aula/ListAulasDisponiveisService");

test("CreateAlunoService rejects missing fields and mismatched passwords", async () => {
    const service = new CreateAlunoService();

    await assert.rejects(
        service.execute({ nome: "", email: "ana@example.com", senha: "senha", confirmeSenha: "senha" }),
        { message: "Dados faltantes" },
    );
    await assert.rejects(
        service.execute({ nome: "Ana", email: "ana@example.com", senha: "senha", confirmeSenha: "outra" }),
        { message: "As senhas não são iguais" },
    );
});

test("CreateAlunoService stores a password hash and assigns the ALUNO role", async () => {
    const originalCreate = prismaClient.usuario.create;
    let createArgs;
    prismaClient.usuario.create = async (args) => {
        createArgs = args;
        return { id: "aluno-1", nome: args.data.nome, email: args.data.email, role: args.data.role };
    };

    try {
        const result = await new CreateAlunoService().execute({
            nome: "Ana",
            email: "ana@example.com",
            senha: "senha-segura",
            confirmeSenha: "senha-segura",
        });

        assert.equal(result.id, "aluno-1");
        assert.equal(createArgs.data.role, "ALUNO");
        assert.notEqual(createArgs.data.senha, "senha-segura");
        assert.equal(await compare("senha-segura", createArgs.data.senha), true);
        assert.deepEqual(createArgs.omit, { senha: true });
    } finally {
        prismaClient.usuario.create = originalCreate;
    }
});

test("AuthService rejects missing credentials and invalid users or passwords", async () => {
    const service = new AuthService();
    const originalFindFirst = prismaClient.usuario.findFirst;

    await assert.rejects(service.execute({ email: "", senha: "" }), {
        message: "Dados faltandos",
    });

    try {
        prismaClient.usuario.findFirst = async () => null;
        await assert.rejects(service.execute({ email: "x@example.com", senha: "senha" }), {
            message: "Dados invalidos",
        });

        prismaClient.usuario.findFirst = async () => ({
            id: "user-1",
            email: "x@example.com",
            role: "ALUNO",
            senha: await hash("senha-correta", 8),
        });
        await assert.rejects(service.execute({ email: "x@example.com", senha: "errada" }), {
            message: "Dados invalidos",
        });
    } finally {
        prismaClient.usuario.findFirst = originalFindFirst;
    }
});

test("AuthService normalizes email and returns a token with user identity and role", async () => {
    const originalFindFirst = prismaClient.usuario.findFirst;
    const passwordHash = await hash("senha-segura", 8);
    let query;
    prismaClient.usuario.findFirst = async (args) => {
        query = args;
        return {
            id: "user-1",
            email: "ana@example.com",
            role: "PROFESSOR",
            senha: passwordHash,
        };
    };

    try {
        const result = await new AuthService().execute({
            email: "  ANA@EXAMPLE.COM ",
            senha: "senha-segura",
        });
        const payload = verify(result.token, process.env.JWT_SECRET);

        assert.deepEqual(query, { where: { email: "ana@example.com" } });
        assert.equal(result.id, "user-1");
        assert.equal(result.role, "PROFESSOR");
        assert.equal(payload.sub, "user-1");
        assert.equal(payload.role, "PROFESSOR");
    } finally {
        prismaClient.usuario.findFirst = originalFindFirst;
    }
});

test("DetailAlunoService requires an ID and excludes the password from the query", async () => {
    const service = new DetailAlunoService();
    const originalFindFirst = prismaClient.usuario.findFirst;
    let query;
    prismaClient.usuario.findFirst = async (args) => {
        query = args;
        return { id: "aluno-1" };
    };

    try {
        await assert.rejects(service.execute(""), { message: "O ID é necessário" });
        assert.deepEqual(await service.execute("aluno-1"), { id: "aluno-1" });
        assert.deepEqual(query, {
            where: { id: "aluno-1" },
            omit: { senha: true },
        });
    } finally {
        prismaClient.usuario.findFirst = originalFindFirst;
    }
});

test("CreateAulaService rejects incomplete lessons and trims data before saving", async () => {
    const service = new CreateAulaService();
    const originalCreate = prismaClient.aula.create;
    let createArgs;
    prismaClient.aula.create = async (args) => {
        createArgs = args;
        return { id: "aula-1", ...args.data };
    };

    try {
        await assert.rejects(
            service.execute({ titulo: " ", descricao: "Descrição", conteudo: "Conteúdo", professorId: "prof-1" }),
            { message: "Preencha todos os dados da aula" },
        );
        const result = await service.execute({
            titulo: "  Título  ",
            descricao: "  Descrição  ",
            conteudo: "  Conteúdo  ",
            professorId: "prof-1",
        });

        assert.deepEqual(result, {
            id: "aula-1",
            titulo: "Título",
            descricao: "Descrição",
            conteudo: "Conteúdo",
            professorId: "prof-1",
        });
        assert.equal(createArgs.data.titulo, "Título");
        assert.equal(createArgs.data.professorId, "prof-1");
    } finally {
        prismaClient.aula.create = originalCreate;
    }
});

test("lesson listing services apply the expected filters and projections", async () => {
    const originalFindMany = prismaClient.aula.findMany;
    const queries = [];
    prismaClient.aula.findMany = async (args) => {
        queries.push(args);
        return [];
    };

    try {
        await new ListAulasService().execute("prof-1");
        await new ListAulasDisponiveisService().execute();

        assert.deepEqual(queries[0].where, { professorId: "prof-1" });
        assert.deepEqual(queries[0].orderBy, { createdAt: "desc" });
        assert.equal(queries[0].select.professor, undefined);
        assert.deepEqual(queries[1].orderBy, { createdAt: "desc" });
        assert.deepEqual(queries[1].select.professor, { select: { nome: true } });
    } finally {
        prismaClient.aula.findMany = originalFindMany;
    }
});
