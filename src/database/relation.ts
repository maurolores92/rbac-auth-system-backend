/**
 * Los modelos se referencian entre sí. Este alias evita que TypeScript emita la clase como metadato
 * del decorador, que fallaría al importar en círculo.
 */
export type Relation<T> = T
