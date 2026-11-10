import prismaClient from "../../prisma";
import { AulaRequest } from "../../models/aula/AulaRequest";

class CreateAulaService {
    async execute({ titulo, descricao, conteudo, professorId }: AulaRequest & { professorId: string }) {
        if (!titulo?.trim() || !descricao?.trim() || !conteudo?.trim()) {
            throw new Error("Preencha todos os dados da aula");
        }

        return prismaClient.aula.create({
            data: {
                titulo: titulo.trim(),
                descricao: descricao.trim(),
                conteudo: conteudo.trim(),
                professorId,
            },
            select: {
                id: true,
                titulo: true,
                descricao: true,
                conteudo: true,
                createdAt: true,
                updatedAt: true,
            },
        });
    }
}

export { CreateAulaService };
