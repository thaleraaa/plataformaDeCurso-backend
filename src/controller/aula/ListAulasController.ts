import { Request, Response } from "express";
import { ListAulasService } from "../../services/aula/ListAulasService";

class ListAulasController {
    async handle(request: Request, response: Response) {
        const service = new ListAulasService();
        const aulas = await service.execute(response.locals.userId);

        return response.json(aulas);
    }
}

export { ListAulasController };
