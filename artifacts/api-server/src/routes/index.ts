import { Router, type IRouter } from "express";
import healthRouter from "./health";
import healthDataRouter from "./health-data";

const router: IRouter = Router();

router.use(healthRouter);
router.use(healthDataRouter);

export default router;
