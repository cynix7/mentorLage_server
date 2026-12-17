import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import 'dotenv/config'
import Stripe from 'stripe'

const stripe= new Stripe(process.env.STRIPE_SECRET_KEY);

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

const client = new MongoClient(`mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.kksqpax.mongodb.net/`);
export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const connectedClient = await connectToMongoDB();
const database = connectedClient.db('mentorlagbedb');
const tuitions= database.collection('tuitions');
const applications = database.collection('applications');
const paymenst=database.collection('payments');

app.get('/', (req, res) => {
  res.send('Hello World!');
});

// tuition related api

app.get('/tuitions', async (req, res) => {

  const query = {};

  if (req.query.subject) {
    query.subject = req.query.subject;
  }
  if (req.query.classLevel) {
    query.classLevel = req.query.classLevel;
  }
  if (req.query.mode) {
    query.mode = req.query.mode;
  }

  if(req.query.search){
    query.$or = [
      {title: { $regex: req.query.search, $options: 'i' } },
      { subject: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  try {
    const cursor = tuitions.find(query);
    const result = await cursor.toArray();
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.get('/tuitions/:id', async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };  
  try {
    const result = await tuitions.findOne(query);
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/tuitions', async (req, res) => {
  try {
    const tuitionData = req.body;
    const result = await tuitions.insertOne(tuitionData);
    res.send (result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
}); 

app.patch('/tuitions/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const updates = req.body;
    const query = { _id: new ObjectId(id) };
    const result = await tuitions.updateOne(query, { $set: updates });
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.delete('/tuitions/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await tuitions.deleteOne(query);
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// application related api

app.get('/applications', async (req, res) => {

  const query = {};
if (req.query.applicantEmail) {
    query.studentEmail = req.query.applicantEmail;
  }

  if (req.query.tutorEmail) {
    query.tutorEmail = req.query.tutorEmail;
  }

  try {
    const cursor = applications.find(query);
    const result = await cursor.toArray();
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.get('/applications/count', async (req, res) => {
  try {
    const query = {};
    if (req.query.tutorEmail) {
      query.tutorEmail = req.query.tutorEmail;
    }
    const applicantEmail = req.query.applicantEmail || req.query.studentEmail;
    if (applicantEmail) {
      query.studentEmail = applicantEmail;
    }
    const result = await applications.countDocuments(query);
    res.send({ count: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/applications', async (req, res) => {
  try {
    const applicationData = req.body;
    const result = await applications.insertOne(applicationData);
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.delete('/applications/:id', async (req, res) => {
  try {
    const id = req.params.id; 
    const query = { _id: new ObjectId(id) };
    const result = await applications.deleteOne(query);
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.patch('/applications/:id', async (req, res) => {
  try {
    const id = req.params.id; 
    const updates = req.body;
    const query = { _id: new ObjectId(id) };
    const result = await applications.updateOne(query, { $set: updates });
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//payments related api

app.post('/pricing/chekout-verify', async(req,res)=>{
  const {sessionId}=req.body;
  const {status,
    payment_status
    customer_email,
    metadata,
    payment_intent,
    customer_details}= await stripe.chekout.sessions.retrieve(sessionId);

    if (status === 'complete' && payment_status ==='paid'){
const payment={
      sessionId,
      status,
      payment_status,
      customer_email,
      userid:metadata.userId,
      payment_date=new Date(),
      payment_intent
    }
    const result=await payments.insertOne(payment);

    const query={_id=new ObjectId(metadata.userId)}

  const updatedDoc={
    $set:{
      premium : true
    }
  }
  const updatedResult=await users.updateOne(
    query,
    updatedDoc
  )
  res.send({success:true,result,updatedResult});
  return
    }

  res.send({success:false, message : 'Payment verification failed'});

})

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
export default app;