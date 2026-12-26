import { expect, test } from "vitest";
import { leerAcceso, puedeVerReales } from "./acceso";

const YO = "123";
const cabeceras = (id?: string, idp = "github", nombre = "ana") =>
  new Headers(
    id === undefined
      ? {}
      : { "X-MS-CLIENT-PRINCIPAL-ID": id, "X-MS-CLIENT-PRINCIPAL-IDP": idp, "X-MS-CLIENT-PRINCIPAL-NAME": nombre },
  );

test("sin haber entrado, es un visitante", () => {
  expect(leerAcceso(cabeceras(), YO)).toEqual({ tipo: "visitante" });
});

test("con la cuenta indicada, es el propietario", () => {
  expect(leerAcceso(cabeceras(YO), YO)).toEqual({ tipo: "propietario", nombre: "ana" });
});

test.each([
  ["otro número", cabeceras("1234")],
  ["el mismo número en otro proveedor", cabeceras(YO, "aad")],
  ["el número del propietario puesto como nombre", cabeceras("9", "github", YO)],
  ["una cabecera repetida", cabeceras(`${YO}, ${YO}`)],
])("con %s, es una cuenta ajena", (_, recibidas) => {
  expect(leerAcceso(recibidas, YO).tipo).toBe("ajeno");
});

test("sin proveedor, no es el propietario", () => {
  expect(leerAcceso(new Headers({ "X-MS-CLIENT-PRINCIPAL-ID": YO }), YO).tipo).toBe("ajeno");
});

test.each([undefined, "", " ", "0", "ana", "123,456"])(
  "sin un propietario válido (%j), se ignoran las cabeceras",
  (propietario) => {
    expect(leerAcceso(cabeceras(propietario || YO), propietario)).toEqual({ tipo: "desactivado" });
  },
);

test("fuera de desarrollo, solo el propietario puede ver los datos reales", () => {
  expect(puedeVerReales({ tipo: "propietario", nombre: "" }, "production")).toBe(true);
  expect(puedeVerReales({ tipo: "ajeno", nombre: "" }, "production")).toBe(false);
  expect(puedeVerReales({ tipo: "visitante" }, "production")).toBe(false);
  expect(puedeVerReales({ tipo: "desactivado" }, undefined)).toBe(false);
  expect(puedeVerReales({ tipo: "desactivado" }, "development")).toBe(true);
});

test.each([
  ["el usuario de GitHub, si el perfil no tiene nombre", { claims: [{ typ: "urn:github:login", val: "ana-gh" }] }, "ana-gh"],
  ["nada, si tampoco llega el usuario", { claims: [] }, ""],
  ["nada, si los datos no tienen la forma esperada", null, ""],
])("como nombre se usa %s", (_, datos, nombre) => {
  const recibidas = cabeceras(YO, "github", "");
  recibidas.set("X-MS-CLIENT-PRINCIPAL", Buffer.from(JSON.stringify(datos)).toString("base64"));
  expect(leerAcceso(recibidas, YO)).toEqual({ tipo: "propietario", nombre });
});

test("los demás datos no cambian quién es el propietario", () => {
  const recibidas = cabeceras("9", "github", "");
  const datos = { claims: [{ typ: "urn:github:id", val: YO }, { typ: "urn:github:login", val: "otra" }] };
  recibidas.set("X-MS-CLIENT-PRINCIPAL", Buffer.from(JSON.stringify(datos)).toString("base64"));
  expect(leerAcceso(recibidas, YO)).toEqual({ tipo: "ajeno", nombre: "otra" });
});
