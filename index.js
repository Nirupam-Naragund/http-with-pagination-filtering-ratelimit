const express = require("express");
const { v4: uuid } = require("uuid");
const rateLimiter = require("./ratelimiter");




const app = express();
app.use(express.json());
app.use(rateLimiter(30, 60 * 1000));

const PORT = 3000;

// In-memory DB
const notes = [];

// Health check
app.get("/", (req, res) => {
  res.status(200).json({ status: "OK" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

app.post("/api/v1/notes", (req, res) => {
    const {title, content} = req.body;
    if(!title || !content) {
        return res.status(400).json({error: "Title and content are required"});
    }

    const newNote={
        id: uuid(),
        title,
        content,
        createdAt: new Date().toISOString()
    }
    notes.push(newNote);
    res.status(201).json(newNote);
});

app.get("/api/v1/notes", (req, res) => {
    let {page=1,limit=5,title} = req.query;
    page = parseInt(page);
    limit = parseInt(limit);

    let filteredNotes = notes;
    if(title){
        filteredNotes = filteredNotes.filter(note => note.title.toLowerCase().includes(title.toLowerCase()));
    }
    const start=(page-1)*limit;
    const end = start + limit;
    const paginatedNotes = filteredNotes.slice(start, end);
    res.status(200).json({
        page,
        limit,
        total: filteredNotes.length,
        notes: paginatedNotes
    });
});

app.get("/api/v1/notes/:id", (req, res) => {
    const {id} = req.params;
    const note = notes.find(n => n.id === id);
    if(!note){
        return res.status(404).json({error: "Note not found"});
    }
    res.status(200).json(note);
});

app.patch("/api/v1/notes/:id", (req, res) => { 
    const {id} = req.params;
    const {title, content} = req.body;
    const note = notes.find(n => n.id === id);
    if(!note){
        return res.status(404).json({error: "Note not found"});
    }

    if(title) note.title = title;
    if(content) note.content = content; 
    res.status(200).json(note);
});

app.delete("/api/v1/notes/:id", (req, res) => {
    const {id} = req.params;
    const noteIndex = notes.findIndex(n => n.id === id);    
    if(noteIndex === -1){
        return res.status(404).json({error: "Note not found"});
    }           
    notes.splice(noteIndex, 1);
    res.status(204).send();
});

const idempotencyStore = new Map();

app.post("/api/v1/notes-idempotent", (req, res) => {
    const idempotencyKey = req.headers['idempotency-key'];  
    if(!idempotencyKey){
        return res.status(400).json({error: "Idempotency-Key header is required"});
    }
    if(idempotencyStore.has(idempotencyKey)){
        return res.status(200).json(idempotencyStore.get(idempotencyKey));
    }
    const {title, content} = req.body;
    if(!title || !content) {
        return res.status(400).json({error: "Title and content are required"});
    }
    const newNote={
        id: uuid(),
        title,
        content,
        createdAt: new Date().toISOString()
    }
    notes.push(newNote);
    idempotencyStore.set(idempotencyKey, newNote);
    res.status(201).json(newNote);
});