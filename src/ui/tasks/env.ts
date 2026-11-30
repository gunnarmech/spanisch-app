import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Task } from '../../engine/round';
import type { Situation } from '../../content/types';

export type RoundEnv = {
  situations: Situation[];
  /** Der Bestätigungston ist eingeschaltet; Ansagen warten dann bei richtiger Antwort, bis er verklungen ist. */
  chimeOn?: boolean;
  /** Ton-Adresse für einen Audioschlüssel der Aufgabe, oder null, wenn es keinen Ton gibt. */
  urlFor(task: Task, key: string): string | null;
};

export const RoundEnvContext = createContext<RoundEnv>({ situations: [], urlFor: () => null, chimeOn: false });

export const useRoundEnv = () => useContext(RoundEnvContext);
