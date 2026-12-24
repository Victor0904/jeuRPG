// Donneurs de quêtes : qui ils sont. Le module « monde » les place dans ses villages avec le même id (POSTES, src/world/settlements.ts) ;
// une quête dont le donneur n'est placé nulle part reste invisible.
import type { ZoneId } from '../sim/types';

export interface PnjQuete { id: string; name: string; title: string; zone: ZoneId; race: 'humain' | 'elfe' | 'orque'; sex: 'f' | 'm'; lines: string[] }

export const PNJ_QUETES: PnjQuete[] = [
  // Hautebrise
  { id: 'perrin', name: 'Perrin Lanterneau', title: 'Allumeur de lanternes', zone: 'hautebrise', race: 'humain', sex: 'm', lines: ['On s’est déjà vus ? Pardon. Je le note, cette fois.', 'Une lanterne, ça ne demande pas grand-chose. Juste qu’on y pense.'] },
  { id: 'isaure', name: 'Dame Isaure', title: 'Régente des Marches', zone: 'hautebrise', race: 'humain', sex: 'f', lines: ['Six provinces, douze doléances par jour. Parlez vite et vrai.'] },
  { id: 'corvin', name: 'Maître Corvin', title: 'Archiviste', zone: 'hautebrise', race: 'humain', sex: 'm', lines: ['Il manque des pages. Toujours les mêmes, dans tous les livres.'] },
  // Valdoré
  { id: 'odeline', name: 'Odeline Courtepaille', title: 'Aubergiste du Coq-Lune', zone: 'valdore', race: 'humain', sex: 'f', lines: ['Essuie tes bottes. Le héros aussi, il essuie ses bottes.'] },
  { id: 'bastien', name: 'Bastien Fauchepré', title: 'Éleveur de chevaux', zone: 'valdore', race: 'humain', sex: 'm', lines: ['Un cheval, ça ne ment pas. Ça mord, mais ça ne ment pas.'] },
  { id: 'grelot', name: 'Grelot', title: 'Ancien puglin de Cuivre-Creux', zone: 'valdore', race: 'orque', sex: 'm', lines: ['Grelot ne vole plus. Grelot emprunte longtemps.'] },
  // Bois d'Ambrelune
  { id: 'ysolene', name: 'Ysolène', title: 'Gardienne des lisières', zone: 'ambrelune', race: 'elfe', sex: 'f', lines: ['Marche doucement. Ici, les racines écoutent.'] },
  { id: 'aubin', name: 'Aubin Vertecolle', title: 'Herboriste', zone: 'ambrelune', race: 'humain', sex: 'm', lines: ['Celui-là guérit la toux. Celui-là aussi, mais une seule fois.'] },
  // Marais de Fangebrume
  { id: 'mahaut', name: 'Mahaut la Passeuse', title: 'Batelière', zone: 'fangebrume', race: 'humain', sex: 'f', lines: ['L’eau monte d’un doigt par an. J’ai arrêté de compter les doigts.'] },
  { id: 'anselme', name: 'Frère Anselme', title: 'Dernier moine du Temple', zone: 'fangebrume', race: 'humain', sex: 'm', lines: ['Je prie pour les noyés. Certains répondent, c’est bien le problème.'] },
  // Dunes de Cendrécarlate
  { id: 'naim', name: 'Naïm Sablegarde', title: 'Chef de caravane', zone: 'cendrecarlate', race: 'humain', sex: 'm', lines: ['Le désert est honnête : il veut ta mort, et il le dit.'] },
  { id: 'safira', name: 'Safira Vent-Debout', title: 'Dernière dragonnière', zone: 'cendrecarlate', race: 'elfe', sex: 'f', lines: ['Mes ailes sont mortes de vieillesse. J’ai gardé la selle.'] },
  // Cimes de Givrefer
  { id: 'sigrune', name: 'Sigrune Tranche-Givre', title: 'Capitaine des Cimes', zone: 'givrefer', race: 'orque', sex: 'f', lines: ['Bois. Ensuite, parle. Le froid écoute mal.'] },
  { id: 'torvald', name: 'Torvald Demi-Barbe', title: 'Trappeur', zone: 'givrefer', race: 'humain', sex: 'm', lines: ['L’autre moitié de la barbe ? Un ours blanc la porte. Elle lui va bien.'] },
  // Désolation d'Obsidienne
  { id: 'braisine', name: 'Braisine', title: 'Forgeronne du dernier camp', zone: 'obsidienne', race: 'orque', sex: 'f', lines: ['La lave est à qui ose s’en approcher. Donc à moi.'] },
  { id: 'eudes', name: 'Eudes le Survivant', title: 'Éclaireur', zone: 'obsidienne', race: 'humain', sex: 'm', lines: ['Nous étions quarante. Je raconte bien les histoires, alors on m’a laissé revenir.'] },
];
