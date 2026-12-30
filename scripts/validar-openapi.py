#!/usr/bin/env python3
"""
URUKAIS — EL ARCHIVO OSCURO · Validador del contrato OpenAPI

Comprueba tres cosas:

  1. Que `docs/openapi/openapi.yaml` es YAML válido y que todas las referencias
     internas ($ref) resuelven.
  2. Que el contrato cubre exactamente las rutas que implementa el backend
     (`backend/src/server.js` y `backend/src/routes/*.js`): ni endpoints sin
     documentar, ni endpoints documentados que no existan.
  3. Que cada operación tiene `summary`, `tags` y al menos una respuesta 2xx.

Si está instalado `openapi-spec-validator`, valida además el documento contra el
metaesquema oficial de OpenAPI 3.1 (opcional, no obligatorio).

Uso:
    python3 scripts/validar-openapi.py
    python3 scripts/validar-openapi.py --estricto   # exige openapi-spec-validator

Requiere solo PyYAML (`python3 -c "import yaml"`); si usas el entorno de MkDocs,
este script funciona tal cual.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.stderr.write(
        "Falta PyYAML. Instálalo en el entorno de la documentación:\n"
        "    python3 -m venv .venv-doc && .venv-doc/bin/pip install mkdocs-material\n"
        "    .venv-doc/bin/python scripts/validar-openapi.py\n"
    )
    sys.exit(2)

RAIZ = Path(__file__).resolve().parent.parent
CONTRATO = RAIZ / "docs" / "openapi" / "openapi.yaml"

# Dónde se monta cada router dentro de la aplicación Express (ver server.js).
MONTAJE = {
    "server.js": "",  # las rutas de server.js se declaran a nivel de app (ruta completa: /api…)
    "routes/salud.js": "/api",
    "routes/catalogo.js": "/api",
    "routes/auth.js": "/api/auth",
    "routes/usuario.js": "/api",
    "routes/estadisticas.js": "/api",
}

RE_RUTA = re.compile(r"""router\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]""")
RE_APP = re.compile(r"""app\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]""")
RE_REF = re.compile(r"""\$ref:\s*['"]?#/components/(\w+)/([\w.]+)['"]?""")

METODOS = ("get", "post", "put", "patch", "delete", "head", "options", "trace")


def ruta_de(ruta_express: str, base: str) -> str:
    """Convierte '/auth/login' + '/api/auth' en '/auth/login' (sin el prefijo /api)."""
    completa = (base.rstrip("/") + "/" + ruta_express.lstrip("/")).replace("//", "/")
    if completa.startswith("/api"):
        completa = completa[len("/api"):] or "/"
    completa = re.sub(r":(\w+)", r"{\1}", completa)  # :slug → {slug}
    return completa or "/"


def rutas_reales() -> list[tuple[str, str]]:
    """Devuelve (metodo, ruta) tal y como están implementadas en el backend."""
    encontradas: set[tuple[str, str]] = set()
    for nombre, base in MONTAJE.items():
        archivo = RAIZ / "backend" / "src" / nombre
        if not archivo.exists():
            sys.stderr.write(f"No encuentro {archivo}\n")
            sys.exit(2)
        texto = archivo.read_text(encoding="utf-8")
        patron = RE_APP if nombre == "server.js" else RE_RUTA
        for metodo, ruta in patron.findall(texto):
            encontradas.add((metodo.lower(), ruta_de(ruta, base)))
    return sorted(encontradas, key=lambda x: (x[1], x[0]))


def errores_de_estructura(contrato: dict) -> list[str]:
    fallos: list[str] = []
    for ruta, item in (contrato.get("paths") or {}).items():
        if not isinstance(item, dict):
            fallos.append(f"{ruta}: la entrada de paths no es un objeto")
            continue
        operaciones = [m for m in METODOS if m in item]
        if not operaciones:
            fallos.append(f"{ruta}: sin métodos HTTP")
        for metodo in operaciones:
            op = item[metodo]
            etiqueta = f"{metodo.upper()} {ruta}"
            if not op.get("summary"):
                fallos.append(f"{etiqueta}: falta summary")
            if not op.get("tags"):
                fallos.append(f"{etiqueta}: falta tags")
            respuestas = op.get("responses") or {}
            if not respuestas:
                fallos.append(f"{etiqueta}: sin responses")
            elif not any(str(c).startswith("2") for c in respuestas):
                fallos.append(f"{etiqueta}: sin ninguna respuesta 2xx")
        # Parámetros de ruta: todos deben ser required
        for p in item.get("parameters", []) or []:
            if isinstance(p, dict) and p.get("in") == "path" and not p.get("required", False):
                fallos.append(f"{ruta}: el parámetro de ruta {p.get('name')} no es required")
    return fallos


def refs_rotas(texto: str, contrato: dict) -> list[str]:
    rotas = []
    for tipo, nombre in re.findall(r"""\$ref:\s*['"]?#/components/(\w+)/([\w.]+)['"]?""", texto):
        if nombre not in (contrato.get("components", {}).get(tipo) or {}):
            rotas.append(f"components/{tipo}/{nombre}")
    return rotas


def main() -> int:
    if not CONTRATO.exists():
        sys.stderr.write(f"No existe {CONTRATO}\n")
        return 2

    texto = CONTRATO.read_text(encoding="utf-8")
    try:
        contrato = yaml.safe_load(texto)
    except yaml.YAMLError as error:
        sys.stderr.write(f"YAML inválido en {CONTRATO.name}:\n{error}\n")
        return 1

    fallos: list[str] = []
    version = str(contrato.get("openapi", ""))
    if not version.startswith("3."):
        fallos.append(f"openapi: se esperaba 3.x y hay {version!r}")
    for clave in ("info", "paths"):
        if not contrato.get(clave):
            fallos.append(f"falta la sección {clave}")
    info = contrato.get("info") or {}
    for clave in ("title", "version"):
        if not info.get(clave):
            fallos.append(f"info: falta {clave}")

    rotas = refs_rotas(texto, contrato)
    fallos += [f"referencia rota: {r}" for r in rotas]

    fallos += errores_de_estructura(contrato)

    # Cobertura: backend real ⇄ contrato
    reales = set(rutas_reales())
    documentadas = set()
    for ruta, item in (contrato.get("paths") or {}).items():
        if isinstance(item, dict):
            for metodo in METODOS:
                if metodo in item:
                    documentadas.add((metodo, ruta))

    sin_documentar = sorted(reales - documentadas)
    fantasma = sorted(documentadas - reales)
    fallos += [f"ruta real sin documentar: {m.upper()} {r}" for m, r in sin_documentar]
    fallos += [f"ruta documentada que no existe en el backend: {m.upper()} {r}" for m, r in fantasma]

    print(f"Contrato : {CONTRATO.relative_to(RAIZ)} · OpenAPI {version}")
    print(f"Operaciones: {len(documentadas)} documentadas · {len(reales)} en el backend")

    # Validación opcional contra el metaesquema oficial
    estricto = "--estricto" in sys.argv
    try:
        from openapi_spec_validator import validate  # type: ignore
    except ImportError:
        if estricto:
            sys.stderr.write("--estricto pide openapi-spec-validator (pip install openapi-spec-validator)\n")
            return 1
        print("Metaesquema: openapi-spec-validator no instalado (se omite; instala con pip para validación oficial)")
    else:
        try:
            validate(contrato)
        except Exception as error:  # noqa: BLE001
            fallos.append(f"metaesquema OpenAPI: {type(error).__name__}: {error}")
        else:
            print("Metaesquema: OpenAPI 3.1 válido ✓")

    if fallos:
        print("\nFALLOS:")
        for f in fallos:
            print(f"  - {f}")
        return 1

    print("\nContrato OpenAPI correcto: cubre el backend y las referencias resuelven.")
    return 0


if __name__ == "__main__":
    sys.exit(main())