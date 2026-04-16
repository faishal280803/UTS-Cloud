require('dotenv').config();
const express = require('express');
const multer = require('multer');
const multerS3 = require('multer-s3');
const { S3Client } = require('@aws-sdk/client-s3');
const mysql = require('mysql2'); // Library untuk RDS
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// 1. Koneksi ke Database RDS
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect((err) => {
    if (err) console.error('Gagal koneksi RDS:', err);
    else console.log('Terhubung ke database RDS');
});

// 2. Konfigurasi S3
const s3 = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const upload = multer({
    storage: multerS3({
        s3: s3,
        bucket: process.env.AWS_BUCKET_NAME,
        acl: 'public-read',
        key: function (req, file, cb) {
            cb(null, `healtcare/${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`);
        }
    })
});

// 3. Endpoint Upload (Simpan ke S3 & RDS)
app.post('/api/upload-dokumen', upload.single('image'), (req, res) => {
    try {
        if (!req.file) return res.status(400).send('File missing');

        const { nama, catatan } = req.body;
        const url_foto = req.file.location;

        // Query simpan data ke RDS
        const sql = "INSERT INTO laporan (nama_dokumen, catatan, url_foto) VALUES (?, ?, ?)";
        db.query(sql, [nama, catatan, url_foto], (err, result) => {
            if (err) return res.status(500).json({ success: false, error: err.message });
            
            res.status(200).json({
                success: true,
                message: 'Data tersimpan di S3 dan RDS!',
                data: { url_foto }
            });
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.listen(3000, () => console.log('Server running on port 3000'));