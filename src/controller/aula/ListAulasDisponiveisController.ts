import { Request, Response } from "express";
import { ListAulasDisponiveisService } from "../../services/aula/ListAulasDisponiveisService";

class ListAulasDisponiveisController {
    async handle(request: Request, response: Response) {
        const service = new ListAulasDisponiveisService();
        const aulas = await service.execute();

        return response.json(aulas);
    }
}

export { ListAulasDisponiveisController };
