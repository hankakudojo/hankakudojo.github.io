import "./style.css";
import "./generated/fonts.css";
import { startApp } from "./app/app.ts";
import { countVisit } from "./app/visits.ts";

countVisit();
startApp();
