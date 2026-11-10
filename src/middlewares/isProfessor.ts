import { Request, Response, NextFunction } from "express";

export function isProfessor(
    request: Request,
    response: Response,
    next: NextFunction,
) {
    if (response.locals.role !== "PROFESSOR") {
        return response.status(403).json({
            error: "Apenas professores podem acessar este recurso",
        });
    }

    return next();
}
