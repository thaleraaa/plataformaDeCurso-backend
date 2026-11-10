import prismaClient from "../../prisma";

class ListAulasDisponiveisService {
    async execute() {
        return prismaClient.aula.findMany({
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                titulo: true,
                descricao: true,
                conteudo: true,
                createdAt: true,
                updatedAt: true,
                professor: {
                    select: {
                        nome: true,
                    },
                },
            },
        });
    }
}

export { ListAulasDisponiveisService };
