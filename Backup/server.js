/**
 * Servidor MCP PostgreSQL + Qwen3 + Charts
 * =========================================
 * 
 * Este servidor:
 * 1. Conecta con el MCP oficial de PostgreSQL de Anthropic
 * 2. Usa Ollama (Qwen3) para generar SQL desde lenguaje natural
 * 3. Genera graficos con MCP Chart de AntV (4 tipos)
 * 4. Expone una API REST para Python/Full Stack
 * 
 * Graficos soportados: bar, column, line, pie
 */

const express = require('express');
const cors = require('cors');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

// ============================================================
// CONFIGURACION
// ============================================================

const CONFIG = {
    PORT: 3000,
    DB_URL: 'postgresql://postgres:postgres@localhost:5432/empresa',
    OLLAMA_URL: 'http://localhost:11434',
    MODELO: 'qwen3',
    CHART_COMMAND: 'cmd',
    CHART_ARGS: ['/c', 'npx', '-y', '@antv/mcp-server-chart']
};

// Palabras clave que indican que el usuario quiere un grafico
const PALABRAS_GRAFICO = [
    'grafico', 'grafica', 'chart', 'visualiza', 'dibuja', 
    'diagrama', 'plot', 'barras', 'lineas', 'pastel', 'pie', 'columnas', 'tarta'
];

// Mapeo de tipos de grafico (solo 4 tipos soportados)
const TIPOS_GRAFICO = {
    // Bar chart (barras horizontales)
    'barras': 'bar',
    'barra': 'bar',
    'bar': 'bar',
    'horizontal': 'bar',
    // Column chart (barras verticales)
    'columnas': 'column',
    'columna': 'column',
    'column': 'column',
    'vertical': 'column',
    // Line chart (lineas)
    'lineas': 'line',
    'linea': 'line',
    'line': 'line',
    'tendencia': 'line',
    'evolucion': 'line',
    // Pie chart (tarta)
    'pastel': 'pie',
    'pie': 'pie',
    'circular': 'pie',
    'tarta': 'pie',
    'torta': 'pie',
    'proporcion': 'pie',
    'porcentaje': 'pie'
};

// Tipos de grafico permitidos
const TIPOS_PERMITIDOS = ['bar', 'column', 'line', 'pie'];

// ============================================================
// CLIENTE MCP POSTGRESQL
// ============================================================

class MCPPostgresClient {
    constructor() {
        this.client = null;
        this.transport = null;
    }
    
    async connect() {
        this.transport = new StdioClientTransport({
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-postgres', CONFIG.DB_URL]
        });
        
        this.client = new Client({
            name: 'chatbot-sql-client',
            version: '1.0.0'
        }, {
            capabilities: {}
        });
        
        await this.client.connect(this.transport);
        console.log('>> MCP PostgreSQL conectado');
        return this;
    }
    
    async disconnect() {
        if (this.client) {
            await this.client.close();
        }
    }
    
    async query(sql) {
        try {
            const result = await this.client.callTool({
                name: 'query',
                arguments: { sql }
            });
            
            if (result.content && result.content[0]) {
                const text = result.content[0].text;
                try {
                    return { exito: true, datos: JSON.parse(text), error: null };
                } catch {
                    return { exito: true, datos: text, error: null };
                }
            }
            return { exito: true, datos: [], error: null };
        } catch (error) {
            return { exito: false, datos: [], error: error.message };
        }
    }
    
    async getSchema() {
        const tablasResult = await this.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        `);
        
        if (!tablasResult.exito) {
            return `Error: ${tablasResult.error}`;
        }
        
        let schema = 'SCHEMA DE LA BASE DE DATOS:\n';
        
        for (const row of tablasResult.datos) {
            const tabla = row.table_name;
            const colsResult = await this.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = '${tabla}'
                ORDER BY ordinal_position
            `);
            
            if (colsResult.exito) {
                schema += `\nTabla: ${tabla}\n`;
                for (const col of colsResult.datos) {
                    schema += `  - ${col.column_name} (${col.data_type})\n`;
                }
            }
        }
        return schema;
    }
    
    async listTables() {
        const result = await this.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        `);
        
        if (result.exito) {
            return result.datos.map(r => r.table_name);
        }
        return [];
    }
}

// ============================================================
// CLIENTE MCP CHART
// ============================================================

class MCPChartClient {
    constructor() {
        this.client = null;
        this.transport = null;
    }
    
    async connect() {
        this.transport = new StdioClientTransport({
            command: CONFIG.CHART_COMMAND,
            args: CONFIG.CHART_ARGS
        });
        
        this.client = new Client({
            name: 'chatbot-chart-client',
            version: '1.0.0'
        }, {
            capabilities: {}
        });
        
        await this.client.connect(this.transport);
        console.log('>> MCP Chart conectado');
        return this;
    }
    
    async disconnect() {
        if (this.client) {
            await this.client.close();
        }
    }
    
    async generateChart(chartType, data) {
        try {
            // Validar tipo de grafico
            if (!TIPOS_PERMITIDOS.includes(chartType)) {
                return { 
                    exito: false, 
                    url: null, 
                    error: `Tipo de grafico no soportado: ${chartType}. Usa: ${TIPOS_PERMITIDOS.join(', ')}` 
                };
            }
            
            const toolName = `generate_${chartType}_chart`;
            console.log(`>> Llamando tool: ${toolName}`);
            console.log(`>> Datos: ${JSON.stringify(data)}`);
            
            const result = await this.client.callTool({
                name: toolName,
                arguments: { data }
            });
            
            if (result.content && result.content[0]) {
                const texto = result.content[0].text;
                
                // Extraer URL de imagen
                const urlMatch = texto.match(/https?:\/\/[^\s"'<>]+/i);
                if (urlMatch) {
                    return { exito: true, url: urlMatch[0], error: null };
                }
                
                return { exito: true, url: null, raw: texto, error: null };
            }
            
            return { exito: false, url: null, error: 'Sin resultado del MCP Chart' };
        } catch (error) {
            return { exito: false, url: null, error: error.message };
        }
    }
}

// ============================================================
// OLLAMA (QWEN3)
// ============================================================

async function llamarOllama(prompt, temperature = 0.1) {
    try {
        const response = await fetch(`${CONFIG.OLLAMA_URL}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: CONFIG.MODELO,
                messages: [{ role: 'user', content: prompt }],
                stream: false,
                options: { temperature }
            })
        });
        
        const data = await response.json();
        return data.message?.content || '';
    } catch (error) {
        console.error('Error llamando Ollama:', error.message);
        return `ERROR: ${error.message}`;
    }
}

function generarSQL(pregunta, schema) {
    const prompt = `/no_think
Genera SOLO la query SQL para PostgreSQL. Sin explicaciones, sin markdown.

REGLAS:
- Solo SELECT
- Incluye LIMIT 100 (excepto en COUNT/SUM/AVG sin GROUP BY)
- Usa ILIKE para busquedas de texto
- Para fechas usa EXTRACT(MONTH FROM columna)

${schema}

GLOSARIO:
- ventas totales = SUM(total)
- noviembre = EXTRACT(MONTH FROM date) = 11
- diciembre = EXTRACT(MONTH FROM date) = 12
- productos mas vendidos = GROUP BY product_name ORDER BY SUM(quantity) DESC
- ventas por region = GROUP BY region

PREGUNTA: ${pregunta}

SQL:`;

    return llamarOllama(prompt, 0.1);
}

function formatearRespuesta(pregunta, datos) {
    if (!datos || datos.length === 0) {
        return 'No se encontraron datos para tu consulta.';
    }
    
    if (datos.length === 1 && Object.keys(datos[0]).length === 1) {
        const valor = Object.values(datos[0])[0];
        return `El resultado es: ${valor}`;
    }
    
    const prompt = `/no_think
Responde brevemente (1-2 frases) a la pregunta basandote en los datos.
No menciones SQL ni bases de datos.

Pregunta: ${pregunta}
Datos: ${JSON.stringify(datos.slice(0, 5))}
Total registros: ${datos.length}

Respuesta:`;

    return llamarOllama(prompt, 0.3);
}

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function detectarPeticionGrafico(pregunta) {
    const preguntaLower = pregunta.toLowerCase();
    
    for (const palabra of PALABRAS_GRAFICO) {
        if (preguntaLower.includes(palabra)) {
            return true;
        }
    }
    return false;
}

function detectarTipoGrafico(pregunta) {
    const preguntaLower = pregunta.toLowerCase();
    
    for (const [palabra, tipo] of Object.entries(TIPOS_GRAFICO)) {
        if (preguntaLower.includes(palabra)) {
            return tipo;
        }
    }
    // Por defecto, grafico de barras
    return 'bar';
}

function prepararDatosParaGrafico(datos) {
    // Formato universal para todos los graficos: {category, value}
    // El MCP Chart de AntV espera este formato para bar, column, line y pie
    
    if (!Array.isArray(datos) || datos.length === 0) {
        return [];
    }
    
    return datos.map(row => {
        const values = Object.values(row);
        return {
            category: String(values[0]),
            value: parseFloat(values[1]) || 0
        };
    });
}

function validarSQL(sql) {
    const sqlUpper = sql.toUpperCase().trim();
    
    if (!sqlUpper.startsWith('SELECT')) {
        return { valido: false, mensaje: 'Solo se permiten consultas SELECT' };
    }
    
    const prohibidas = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE'];
    for (const op of prohibidas) {
        if (new RegExp(`\\b${op}\\b`).test(sqlUpper)) {
            return { valido: false, mensaje: `Operacion no permitida: ${op}` };
        }
    }
    
    if (/;\s*\w+/.test(sqlUpper)) {
        return { valido: false, mensaje: 'Multiples statements no permitidos' };
    }
    
    if (sql.includes('--') || sql.includes('/*')) {
        return { valido: false, mensaje: 'Comentarios no permitidos' };
    }
    
    return { valido: true, mensaje: 'OK' };
}

function limpiarSQL(sql) {
    sql = sql.replace(/```sql\s*/gi, '');
    sql = sql.replace(/```\s*/g, '');
    sql = sql.replace(/<think>[\s\S]*?<\/think>/gi, '');
    
    const match = sql.match(/SELECT\s+[\s\S]+/i);
    if (match) {
        sql = match[0];
    }
    
    sql = sql.split(/\s+/).join(' ').trim();
    
    if (!sql.endsWith(';')) {
        sql += ';';
    }
    
    return sql;
}

// ============================================================
// API REST
// ============================================================

async function crearAPI() {
    const app = express();
    
    app.use(cors());
    app.use(express.json());
    
    // Conectar MCP PostgreSQL
    console.log('>> Conectando con MCP PostgreSQL...');
    const mcp = new MCPPostgresClient();
    await mcp.connect();
    
    // Cache del schema
    let schemaCache = null;
    
    // Health check
    app.get('/health', (req, res) => {
        res.json({ status: 'ok' });
    });
    
    // Info
    app.get('/', (req, res) => {
        res.json({
            servicio: 'Chatbot SQL + Charts',
            mcp_postgres: 'PostgreSQL oficial Anthropic',
            mcp_chart: 'AntV Chart',
            modelo: CONFIG.MODELO,
            graficos_soportados: TIPOS_PERMITIDOS,
            endpoints: [
                'POST /api/query - Procesa pregunta (detecta graficos)',
                'POST /api/chart - Genera grafico directamente',
                'GET /api/chart/types - Lista tipos de graficos',
                'GET /api/schema - Obtiene schema',
                'GET /api/tables - Lista tablas',
                'GET /health - Health check'
            ]
        });
    });
    
    // Obtener schema
    app.get('/api/schema', async (req, res) => {
        try {
            if (!schemaCache) {
                schemaCache = await mcp.getSchema();
            }
            res.json({ schema: schemaCache });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    
    // Listar tablas
    app.get('/api/tables', async (req, res) => {
        try {
            const tablas = await mcp.listTables();
            res.json({ tablas });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    
    // Ejemplos
    app.get('/api/ejemplos', (req, res) => {
        res.json({
            ejemplos: [
                'Cuantas ventas hubo en noviembre?',
                'Top 5 productos mas vendidos',
                'Ventas totales por region',
                'Grafico de barras de ventas por region',
                'Grafico de lineas de ventas por mes',
                'Grafico de tarta de ventas por producto',
                'Grafico de columnas de empleados por departamento'
            ]
        });
    });
    
    // Listar tipos de graficos soportados
    app.get('/api/chart/types', (req, res) => {
        res.json({ 
            tipos: TIPOS_PERMITIDOS,
            descripcion: {
                bar: 'Barras horizontales - comparar categorias',
                column: 'Barras verticales - comparar categorias',
                line: 'Lineas - tendencias en el tiempo',
                pie: 'Tarta/circular - proporciones del total'
            }
        });
    });
    
    // ENDPOINT PRINCIPAL: Procesar pregunta
    app.post('/api/query', async (req, res) => {
        const { pregunta, usuario_id = 'anonimo', rol = 'ventas' } = req.body;
        
        const resultado = {
            exito: false,
            tipo: 'texto',
            mensaje: '',
            datos: [],
            columnas: [],
            sql_generado: null,
            grafico: null,
            usuario_id,
            rol
        };
        
        try {
            console.log(`\n>> Pregunta: ${pregunta}`);
            
            // Detectar si pide grafico
            const quiereGrafico = detectarPeticionGrafico(pregunta);
            const tipoGrafico = quiereGrafico ? detectarTipoGrafico(pregunta) : null;
            
            if (quiereGrafico) {
                console.log(`>> Detectado pedido de grafico tipo: ${tipoGrafico}`);
            }
            
            // 1. Obtener schema
            if (!schemaCache) {
                console.log('>> Obteniendo schema...');
                schemaCache = await mcp.getSchema();
            }
            
            // 2. Generar SQL con Qwen3
            console.log('>> Generando SQL con Qwen3...');
            let sql = await generarSQL(pregunta, schemaCache);
            sql = limpiarSQL(sql);
            resultado.sql_generado = sql;
            console.log(`>> SQL: ${sql}`);
            
            // 3. Validar SQL
            const validacion = validarSQL(sql);
            if (!validacion.valido) {
                resultado.mensaje = `SQL rechazado: ${validacion.mensaje}`;
                return res.json(resultado);
            }
            
            // 4. Ejecutar via MCP
            console.log('>> Ejecutando via MCP PostgreSQL...');
            const respuesta = await mcp.query(sql);
            
            if (!respuesta.exito) {
                resultado.mensaje = `Error ejecutando query: ${respuesta.error}`;
                return res.json(resultado);
            }
            
            const datos = respuesta.datos;
            resultado.datos = datos;
            
            if (Array.isArray(datos) && datos.length > 0) {
                resultado.columnas = Object.keys(datos[0]);
            }
            
            // 5. Si quiere grafico, generarlo
            if (quiereGrafico && Array.isArray(datos) && datos.length > 0) {
                console.log('>> Generando grafico...');
                
                try {
                    const chartClient = new MCPChartClient();
                    await chartClient.connect();
                    
                    const datosGrafico = prepararDatosParaGrafico(datos);
                    const chartResult = await chartClient.generateChart(tipoGrafico, datosGrafico);
                    
                    await chartClient.disconnect();
                    
                    if (chartResult.exito && chartResult.url) {
                        resultado.grafico = {
                            tipo: tipoGrafico,
                            url: chartResult.url
                        };
                        resultado.tipo = 'grafico';
                        console.log(`>> Grafico generado: ${chartResult.url}`);
                    } else {
                        console.log('>> Error generando grafico:', chartResult.error);
                        resultado.grafico = { 
                            tipo: tipoGrafico,
                            error: chartResult.error 
                        };
                    }
                } catch (chartError) {
                    console.error('>> Error con MCP Chart:', chartError.message);
                    resultado.grafico = { error: chartError.message };
                }
            }
            
            // 6. Formatear respuesta
            console.log('>> Formateando respuesta...');
            const mensaje = await formatearRespuesta(pregunta, datos);
            
            // Determinar tipo si no es grafico
            if (resultado.tipo !== 'grafico') {
                if (datos.length === 1 && resultado.columnas.length === 1) {
                    resultado.tipo = 'numero';
                } else if (datos.length > 1) {
                    resultado.tipo = 'tabla';
                }
            }
            
            resultado.exito = true;
            resultado.mensaje = mensaje;
            
            console.log(`>> OK`);
            
            res.json(resultado);
            
        } catch (error) {
            console.error('>> Error:', error.message);
            resultado.mensaje = `Error: ${error.message}`;
            res.json(resultado);
        }
    });
    
    // Endpoint para generar grafico directamente
    app.post('/api/chart', async (req, res) => {
        const { tipo = 'bar', datos } = req.body;
        
        // Validar tipo
        if (!TIPOS_PERMITIDOS.includes(tipo)) {
            return res.json({
                exito: false,
                error: `Tipo no soportado: ${tipo}. Usa: ${TIPOS_PERMITIDOS.join(', ')}`
            });
        }
        
        try {
            console.log(`\n>> Generando grafico directo: ${tipo}`);
            
            const chartClient = new MCPChartClient();
            await chartClient.connect();
            
            const datosPreparados = prepararDatosParaGrafico(datos);
            const resultado = await chartClient.generateChart(tipo, datosPreparados);
            
            await chartClient.disconnect();
            
            res.json({
                exito: resultado.exito,
                tipo: tipo,
                url: resultado.url,
                error: resultado.error
            });
            
        } catch (error) {
            console.error('>> Error:', error.message);
            res.json({
                exito: false,
                tipo: tipo,
                url: null,
                error: error.message
            });
        }
    });
    
    // Iniciar servidor
    app.listen(CONFIG.PORT, () => {
        console.log('');
        console.log('============================================================');
        console.log('   SERVIDOR MCP + QWEN3 + CHARTS INICIADO');
        console.log('============================================================');
        console.log(`>> API: http://localhost:${CONFIG.PORT}`);
        console.log(`>> Graficos soportados: ${TIPOS_PERMITIDOS.join(', ')}`);
        console.log('');
        console.log('Endpoints:');
        console.log('  POST /api/query       - Procesa pregunta');
        console.log('  POST /api/chart       - Genera grafico');
        console.log('  GET  /api/chart/types - Tipos de graficos');
        console.log('  GET  /api/schema      - Schema de BD');
        console.log('  GET  /api/tables      - Lista tablas');
        console.log('');
        console.log('Ctrl+C para detener.');
        console.log('============================================================');
    });
}

// ============================================================
// MAIN
// ============================================================

crearAPI().catch(error => {
    console.error('Error iniciando servidor:', error.message);
    process.exit(1);
});