import 'dotenv/config'
import express from 'express'
import { eligibilityRouter } from './routes/eligibility'

const app = express()

app.use((req, res, next) => {
	res.header('Access-Control-Allow-Origin', '*')
	res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
	res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
	if (req.method === 'OPTIONS') { res.sendStatus(204); return }
	next()
})
app.use(express.json())

app.use('/eligibility', eligibilityRouter)

app.listen(process.env.PORT, () => console.log(`zorgo_sales running on :${process.env.PORT}`))