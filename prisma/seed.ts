import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { Pool } from "pg";

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({
    adapter: new PrismaPg(pool),
});

const professorEmail = process.env.SEED_PROFESSOR_EMAIL ?? "professor@exemplo.com";
const professorName = process.env.SEED_PROFESSOR_NAME ?? "Professor padrão";
const professorPassword = process.env.SEED_PROFESSOR_PASSWORD ?? "professor123";

async function main() {
    const senha = await hash(professorPassword, 8);

    const professor = await prisma.usuario.upsert({
        where: { email: professorEmail },
        update: {
            nome: professorName,
            senha,
            role: "PROFESSOR",
        },
        create: {
            nome: professorName,
            email: professorEmail,
            senha,
            role: "PROFESSOR",
        },
        select: {
            id: true,
            nome: true,
            email: true,
            role: true,
        },
    });

    console.log(`Professor disponível: ${professor.email}`);
    console.log(`Senha: ${professorPassword}`);
}

main()
    .catch((error) => {
        console.error("Não foi possível criar o professor:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });
