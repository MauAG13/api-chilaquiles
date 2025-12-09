const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const PORT = 3000;


app.use(cors());
app.use(express.json());


const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'chilaquiles_db'
});

db.connect(err => {
    if (err) {
        console.error('Error conectando a MySQL:', err);
        return;
    }
    console.log('Conectado a la base de datos MySQL');
});


// Obtener Tamaños
app.get('/api/tamanos', (req, res) => {
    const sql = 'SELECT * FROM cat_tamanos';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results);
    });
});

// Crear Nuevo Pedido
app.post('/api/pedidos', (req, res) => {
    const { nombre, telefono, calle, numero, id_tamano, proteina, extras, comentarios, monto_total } = req.body;

    // Busca si el cliente ya existe por su teléfono
    const sqlCheckCliente = 'SELECT id_cliente FROM clientes WHERE telefono = ?';

    db.query(sqlCheckCliente, [telefono], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        let id_cliente;

        if (results.length > 0) {
            // Cliente existe
            id_cliente = results[0].id_cliente;
            insertarPedido(id_cliente);
        } else {
            // Cliente no existe, lo crea
            const sqlCreateCliente = 'INSERT INTO clientes (nombre_completo, telefono, calle, numero_casa) VALUES (?, ?, ?, ?)';
            db.query(sqlCreateCliente, [nombre, telefono, calle, numero], (err, result) => {
                if (err) return res.status(500).json({ error: err.message });
                id_cliente = result.insertId;
                insertarPedido(id_cliente);
            });
        }

        // Inserta el pedido una vez que tenemos el ID del cliente
        function insertarPedido(idCliente) {
            const sqlPedido = `INSERT INTO pedidos (id_cliente, id_tamano, proteina, extras, comentarios, monto_total) VALUES (?, ?, ?, ?, ?, ?)`;
            db.query(sqlPedido, [idCliente, id_tamano, proteina, extras, comentarios, monto_total], (err, result) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Pedido creado exitosamente', id_pedido: result.insertId });
            });
        }
    });
});

// Login Admin
app.post('/api/login', (req, res) => {
    const { usuario, password } = req.body;
    const sql = 'SELECT * FROM administradores WHERE usuario = ? AND password = ?';
    db.query(sql, [usuario, password], (err, results) => {
        if (err) return res.status(500).send(err);
        if (results.length > 0) {
            res.json({ message: 'Login exitoso', admin: results[0] });
        } else {
            res.status(401).json({ message: 'Credenciales incorrectas' });
        }
    });
});

// Obtener Pedidos (Para Dashboard Admin) - Se trae datos combinados
app.get('/api/admin/pedidos', (req, res) => {
    const sql = `
    SELECT p.id_pedido, c.nombre_completo, c.telefono, t.nombre as tamano, p.monto_total, p.estatus, p.fecha_pedido, p.extras, p.comentarios
    FROM pedidos p
    JOIN clientes c ON p.id_cliente = c.id_cliente
    JOIN cat_tamanos t ON p.id_tamano = t.id_tamano
    ORDER BY p.fecha_pedido DESC
  `;
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results);
    });
});

// Actualizar Estatus de Pedido
app.put('/api/pedidos/:id', (req, res) => {
    const { estatus } = req.body;
    const { id } = req.params;
    const sql = 'UPDATE pedidos SET estatus = ? WHERE id_pedido = ?';
    db.query(sql, [estatus, id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ message: 'Estatus actualizado' });
    });
});

// Obtener todos los Clientes
app.get('/api/clientes', (req, res) => {
    const sql = 'SELECT * FROM clientes ORDER BY fecha_registro DESC';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results);
    });
});

// Eliminar Pedido
app.delete('/api/pedidos/:id', (req, res) => {
    const { id } = req.params;
    const sql = 'DELETE FROM pedidos WHERE id_pedido = ?';
    db.query(sql, [id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ message: 'Pedido eliminado' });
    });
});

// Eliminar Cliente con Validación
app.delete('/api/clientes/:id', (req, res) => {
    const { id } = req.params;

    const sqlCheck = 'SELECT COUNT(*) as total FROM pedidos WHERE id_cliente = ?';

    db.query(sqlCheck, [id], (err, results) => {
        if (err) return res.status(500).send(err);

        if (results[0].total > 0) {
            return res.status(400).json({
                message: 'No se puede eliminar: El cliente tiene historial de pedidos.'
            });
        }

        const sqlDelete = 'DELETE FROM clientes WHERE id_cliente = ?';
        db.query(sqlDelete, [id], (err, result) => {
            if (err) return res.status(500).send(err);
            res.json({ message: 'Cliente eliminado correctamente' });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});