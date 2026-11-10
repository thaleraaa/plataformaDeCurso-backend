import { Request, Response } from "express";
import { AulaRequest } from "../../models/aula/AulaRequest";
import { CreateAulaService } from "../../services/aula/CreateAulaService";

class CreateAulaController {
    async handle(request: Request, response: Response) {
        const { titulo, descricao, conteudo }: AulaRequest = request.body;
        const service = new CreateAulaService();
        const aula = await service.execute({
            titulo,
            descricao,
            conteudo,
            professorId: response.locals.userId,
        });

        return response.status(201).json(aula);
    }
}

export { CreateAulaController };
