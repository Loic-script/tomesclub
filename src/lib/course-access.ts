/**
 * L'English course (test de niveau, leçons, vidéos) : ouvert aux membres ou non.
 *
 * Tant que c'est false :
 * - la tuile « Take an English course » de l'accueil porte un cadenas et ne s'ouvre pas ;
 * - le menu « Course » est caché ;
 * - /course, /level-test et /lesson/... renvoient vers l'accueil (même en tapant l'adresse).
 *
 * Pour ouvrir le cours : passer à true.
 */
export const COURSE_OPEN = true;
