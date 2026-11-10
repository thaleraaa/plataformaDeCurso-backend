import prismaClient from "../../prisma";

class ListAulasService {
    async execute(professorId: string) {
        return prismaClient.aula.findMany({
            where: { professorId },
            orderBy: { createdAt: "desc" },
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

export { ListAulasService };
