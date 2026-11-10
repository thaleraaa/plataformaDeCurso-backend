import { Router, Request, Response } from "express";
import { CreateAlunoController } from "./controller/aluno/CreateAlunoController";
import { AuthController } from "./controller/auth/AuthController";
import { DetailAlunoController } from "./controller/aluno/DetailAlunoController";
import { isAuthenticated } from "./middlewares/isAuthenticated";
import { LogoutController } from "./controller/auth/LogoutController";
import { CreateAulaController } from "./controller/aula/CreateAulaController";
import { ListAulasController } from "./controller/aula/ListAulasController";
import { isProfessor } from "./middlewares/isProfessor";
import { ListAulasDisponiveisController } from "./controller/aula/ListAulasDisponiveisController";

const router = Router();

router.get("/test",(request: Request, response: Response) => {
    return response.json({ok: true});
});

router.post("/cadastro", new CreateAlunoController().handle);
router.post("/login", new AuthController().handle);
router.post("/logout", new LogoutController().handle);
router.get("/me", isAuthenticated ,new DetailAlunoController().handle);
router.get("/aulas", isAuthenticated, isProfessor, new ListAulasController().handle);
router.post("/aulas", isAuthenticated, isProfessor, new CreateAulaController().handle);
router.get("/aulas/disponiveis", isAuthenticated, new ListAulasDisponiveisController().handle);

export { router };