#!/usr/bin/env python3
"""
Cliente Python para el Chatbot SQL
==================================

Este cliente consume la API del servidor Node.js que usa MCP.
Puedes usarlo desde:
- Scripts Python
- Jupyter Notebooks
- Cualquier codigo Python

Uso:
    from cliente_chatbot import ChatbotSQL
    
    chatbot = ChatbotSQL()
    resultado = chatbot.preguntar("Cuantas ventas en noviembre?")
    print(resultado)
"""

import requests
import json
from typing import Dict, Any, Optional


class ChatbotSQL:
    """Cliente para el Chatbot SQL con MCP"""
    
    def __init__(self, url: str = "http://localhost:3000"):
        """
        Inicializa el cliente.
        
        Args:
            url: URL del servidor (default: http://localhost:3000)
        """
        self.url = url.rstrip('/')
    
    def health(self) -> bool:
        """Verifica si el servidor esta corriendo"""
        try:
            response = requests.get(f"{self.url}/health", timeout=5)
            return response.status_code == 200
        except:
            return False
    
    def preguntar(
        self, 
        pregunta: str, 
        usuario_id: str = "python_client",
        rol: str = "ventas"
    ) -> Dict[str, Any]:
        """
        Envia una pregunta al chatbot.
        
        Args:
            pregunta: Pregunta en lenguaje natural
            usuario_id: ID del usuario (opcional)
            rol: Rol del usuario (ventas, rrhh, admin)
        
        Returns:
            Dict con: exito, tipo, mensaje, datos, columnas, sql_generado, grafico
        """
        try:
            response = requests.post(
                f"{self.url}/api/query",
                json={
                    "pregunta": pregunta,
                    "usuario_id": usuario_id,
                    "rol": rol
                },
                timeout=120
            )
            
            return response.json()
        
        except requests.exceptions.ConnectionError:
            return {
                "exito": False,
                "mensaje": "Error: No se pudo conectar con el servidor. Asegurate de que esta corriendo (node server.js)",
                "datos": [],
                "columnas": [],
                "sql_generado": None,
                "grafico": None
            }
        except Exception as e:
            return {
                "exito": False,
                "mensaje": f"Error: {e}",
                "datos": [],
                "columnas": [],
                "sql_generado": None,
                "grafico": None
            }
    
    def obtener_schema(self) -> str:
        """Obtiene el schema de la base de datos"""
        try:
            response = requests.get(f"{self.url}/api/schema", timeout=30)
            data = response.json()
            return data.get("schema", "Error obteniendo schema")
        except Exception as e:
            return f"Error: {e}"
    
    def listar_tablas(self) -> list:
        """Lista las tablas disponibles"""
        try:
            response = requests.get(f"{self.url}/api/tables", timeout=10)
            data = response.json()
            return data.get("tablas", [])
        except Exception as e:
            return []
    
    def obtener_ejemplos(self) -> list:
        """Obtiene ejemplos de preguntas"""
        try:
            response = requests.get(f"{self.url}/api/ejemplos", timeout=10)
            data = response.json()
            return data.get("ejemplos", [])
        except:
            return []
    
    def tipos_grafico(self) -> list:
        """Obtiene los tipos de graficos disponibles"""
        try:
            response = requests.get(f"{self.url}/api/chart/types", timeout=10)
            data = response.json()
            return data.get("tipos", [])
        except:
            return []


# ============================================================
# MODO INTERACTIVO
# ============================================================

def modo_interactivo():
    """Modo demo interactivo"""
    
    print("=" * 60)
    print("   CLIENTE PYTHON - CHATBOT SQL")
    print("=" * 60)
    
    chatbot = ChatbotSQL()
    
    # Verificar conexion
    print("\n>> Verificando conexion con el servidor...")
    if not chatbot.health():
        print(">> ERROR: El servidor no esta corriendo.")
        print(">> Ejecuta primero: node server.js")
        return
    
    print(">> Conexion OK")
    
    # Mostrar tablas
    tablas = chatbot.listar_tablas()
    print(f">> Tablas disponibles: {', '.join(tablas)}")
    
    print("\nEscribe 'salir' para terminar.")
    print("Escribe 'schema' para ver la estructura.")
    print("Escribe 'ejemplos' para ver preguntas de ejemplo.")
    print("-" * 60)
    
    while True:
        try:
            pregunta = input("\nPregunta: ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        
        if pregunta.lower() in ['salir', 'exit', 'quit']:
            print("\nHasta luego!")
            break
        
        if pregunta.lower() == 'schema':
            print(chatbot.obtener_schema())
            continue
        
        if pregunta.lower() == 'ejemplos':
            for ej in chatbot.obtener_ejemplos():
                print(f"  - {ej}")
            continue
        
        if not pregunta:
            continue
        
        # Procesar pregunta
        resultado = chatbot.preguntar(pregunta)
        
        print("\n" + "-" * 60)
        
        if resultado.get("exito"):
            # Mostrar mensaje
            print(f">> {resultado.get('mensaje', '')}")
            
            # Mostrar datos si hay tabla
            if resultado.get("tipo") == "tabla" and resultado.get("datos"):
                print(f"\nDatos ({len(resultado['datos'])} filas):")
                for i, fila in enumerate(resultado["datos"][:5]):
                    print(f"  {i+1}. {fila}")
                if len(resultado["datos"]) > 5:
                    print(f"  ... y {len(resultado['datos']) - 5} mas")
            
            # Mostrar SQL
            if resultado.get("sql_generado"):
                print(f"\nSQL: {resultado['sql_generado']}")
            
            # Mostrar grafico si existe
            grafico = resultado.get("grafico")
            if grafico and grafico.get("url"):
                print(f"\n>> GRAFICO URL: {grafico['url']}")
            elif grafico and grafico.get("error"):
                print(f"\n>> Error grafico: {grafico['error']}")
        else:
            print(f">> ERROR: {resultado.get('mensaje', 'Error desconocido')}")


# ============================================================
# EJEMPLO DE USO EN JUPYTER
# ============================================================

def ejemplo_jupyter():
    """
    Ejemplo de como usar el cliente en Jupyter Notebook.
    Copia este codigo en una celda de Jupyter.
    """
    
    ejemplo = '''
# ============================================================
# EJEMPLO PARA JUPYTER NOTEBOOK
# ============================================================

# Celda 1: Importar y crear cliente
from cliente_chatbot import ChatbotSQL
import pandas as pd

chatbot = ChatbotSQL()

# Verificar conexion
print("Conectado:", chatbot.health())

# ============================================================

# Celda 2: Hacer una pregunta
resultado = chatbot.preguntar("Cuantas ventas hubo en noviembre?")

print("Mensaje:", resultado["mensaje"])
print("SQL:", resultado["sql_generado"])

# ============================================================

# Celda 3: Convertir a DataFrame
resultado = chatbot.preguntar("Top 10 productos mas vendidos")

if resultado["exito"] and resultado["datos"]:
    df = pd.DataFrame(resultado["datos"])
    display(df)

# ============================================================

# Celda 4: Pedir un grafico
resultado = chatbot.preguntar("Grafico de barras de ventas por region")

if resultado["exito"]:
    print("Datos:", resultado["datos"])
    if resultado.get("grafico") and resultado["grafico"].get("url"):
        print("URL Grafico:", resultado["grafico"]["url"])
        # Full Stack mostraria esto con <img src={url}>
'''
    
    print(ejemplo)


# ============================================================
# MAIN
# ============================================================

if __name__ == "__main__":
    import sys
    
    if len(sys.argv) > 1 and sys.argv[1] == "ejemplo":
        ejemplo_jupyter()
    else:
        modo_interactivo()