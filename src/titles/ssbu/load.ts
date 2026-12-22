// The data bundled into the site (about 12 KB gzip in total)
import fighters from "../../../data/ssbu/fighters.csv?raw";
import moves from "../../../data/ssbu/moves.csv?raw";
import oos from "../../../data/ssbu/oos.csv?raw";
import schedule from "../../../data/ssbu/schedule.csv?raw";
import { parseData } from "./data.ts";

export const data = parseData({ fighters, moves, oos, schedule });
