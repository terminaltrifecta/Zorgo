import 'dotenv/config'
import express from 'express'
import { eligibilityRouter } from './routes/eligibility'

const app = express()
app.use(express.json())
app.use('/eligibility', eligibilityRouter)

app.listen(3000, () => console.log('zorgo_sales running on :3000'))
