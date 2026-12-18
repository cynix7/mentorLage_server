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
const users=database.collection('user');
const tuitions= database.collection('tuitions');
const applications = database.collection('applications');
const payments=database.collection('payments');

app.get('/', (req, res) => {
  res.send('Hello World!');
});

//user related api
app.get('/user',async(req,res)=>{
  const cursor=users.find({});
  const result= await cursor.toArray();
  res.send(result);
})

app.get('/user/:id/premium', async(req,res)=>{
  try {
    const id=req.params.id;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const query= {_id : new ObjectId(id)};
    const result= await users.findOne(query,{projection:{premium:1}});
    if (!result) {
      return res.status(404).json({ error: 'User not found' });
    }
    // Always return a boolean — the field doesn't exist until first payment
    res.send({ premium: result.premium === true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
})

app.patch('/user/:id/role',async(res,req)=>{

  const id =req.params.id;
  const query={_id: new ObjectId(id)};
const updatedDoc={
  $set : {
    role: req.body.role,
  }
}
const result= await users.updateOne(query,updatedDoc);
res.send(result);
})

// tuition related api

app.get('/tuitions', async (req, res) => {

  const query = {};
  if (req.query.tutorEmail) {
      query.tutorEmail = req.query.tutorEmail;
    }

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


app.get('/tuitions/count', async (req, res) => {
  try {
    const query = {};
    if (req.query.tutorEmail) {
      query.tutorEmail = req.query.tutorEmail;
    }
    const result = await tuitions.countDocuments(query);
    res.send({ count: result });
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

    // One application per student per tuition
    if (applicationData.tuitionId && applicationData.studentEmail) {
      const existing = await applications.findOne({
        tuitionId: applicationData.tuitionId,
        studentEmail: applicationData.studentEmail,
      });
      if (existing) {
        return res.status(409).send({
          error: 'You have already applied for this tuition.',
        });
      }
    }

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

app.post('/pricing/checkout-verify', async(req,res)=>{
  try {
    const {sessionId}=req.body;

    if(!sessionId){
      return res.send({success:false,message: 'Session Id is required'})
    }

    const {
      status,
      payment_status,
      customer_email,
      metadata,
      payment_intent,
    }= await stripe.checkout.sessions.retrieve(sessionId);

    if (status === 'complete' && payment_status ==='paid'){

      const sessionQuery={sessionId};
      const existingPayment= await payments.findOne(sessionQuery);
      if(existingPayment){
        // Revisiting the success page must still count as a successful payment
        return res.send({success:true, alreadyVerified:true, message: 'Payment already verified'});
      }

      // Identify the user: metadata.userId first (set by the checkout
      // session route), fallback to the email Stripe collected at checkout
      let user= null;
      if (metadata?.userId && ObjectId.isValid(metadata.userId)) {
        user= await users.findOne({_id: new ObjectId(metadata.userId)});
      }
      if (!user && customer_email) {
        user= await users.findOne({email: customer_email});
      }
      if (!user) {
        return res.status(404).send({success:false, message: 'No user found for this payment'});
      }

      const payment={
        sessionId,
        status,
        payment_status,
        customer_email,
        userid:user._id.toString(),
        payment_date:new Date(),
        payment_intent
      }
      const result=await payments.insertOne(payment);

      const query={_id: user._id}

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
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
})

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
export default app;