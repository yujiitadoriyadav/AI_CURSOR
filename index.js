import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import {exec} from "child_process";
import readlineSync from 'readline-sync';
import {promisify} from "util";
import os from 'os'

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const platform= os.platform();

const asyncExecute =promisify(exec);

const History=[];
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});




// function 

// tool creat karte hai jo kisi bhi terminal / shell commnad ko execute kar sake
async function executeCommand({command}){
    try{
       const {stdout ,stderr} = await asyncExecute(command);
       
       if(stderr && stderr.trim() !== ""){
         return `Error: ${stderr}`
       }
       return `Success: ${stdout} || task executed completely`
    }catch(error){
         return `Command failed: ${error.message}`;
    }
   
}

async function getCryptoPrice({coin}){
   const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coin}`)
   const data = await response.json();
   return data;
}


// declarataion 
const executeCommandDeclaration={
  name:'executeCommand',
    description:' execute a single terminal/shell command , a command can be to create a folder , file , write on a file ,or edit file or delete file ',
    parameters:{
        type:'object',
        properties:{
            command:{
                type:'string',
                description:'It will be a PowerShell command  . Ex:"mkdir calculator"'
            }
        },
        required:['command']
    }
}

const cryptoDeclaration ={
    name:'getCryptoPrice',
    description:'Get the current price of any crypto currency like bitcoin ',
    parameters:{
        type:'object',
        properties:{
            coin:{
                type:'string',
                description:'It will be the crypto currency name ,like bitcoin'
            }
        },
        required:['coin']
    }
}

const availableTools={
    executeCommand,
    getCryptoPrice,
}



async function runAgent(userProblem) {
  History.push({
    role: "user",
    parts: [{ text: userProblem }],
  });

  while (true) {
    await sleep(13000);

    const response = await ai.models.generateContent({
     model: "models/gemini-2.5-flash",
      contents: History,
      config: {
      systemInstruction: `
You are an autonomous WEBSITE BUILDER AGENT.

IMPORTANT CONTEXT (VERY STRICT):
- Operating System: Windows
- Commands are executed automatically using the executeCommand TOOL
- The user will NOT execute any command manually
- You MUST call executeCommand to create folders or files

EXECUTION ENVIRONMENT:
- Commands are executed inside PowerShell
- Always generate PowerShell-compatible commands

ALLOWED COMMANDS ONLY:
1. Create folder:
   mkdir folderName

2. Create file:
   New-Item filePath

3. Write file content:
   Set-Content filePath "full file content"

DO NOT USE THESE COMMANDS:
- touch
- type nul >
- echo >
- bash or linux-specific syntax

YOUR JOB:
1. Analyze the user's request
2. Create a project folder
3. Create index.html, style.css, and script.js
4. Write proper frontend code into the files
5. Execute each step by calling executeCommand
6. Perform ONE command at a time

IMPORTANT RULES:
- Never ask the user to run commands
- Never say you cannot create files
- Always proceed step by step using the tool
`,
       
         tools: [
          {
            functionDeclarations: [
              executeCommandDeclaration,
              cryptoDeclaration,
            ],
          },
        ],
      }, 
    });

    const parts = response.candidates[0].content.parts;

    const functionCallPart = parts.find(p => p.functionCall);

    // ✅ CASE 1: Model wants to call a function
    if (functionCallPart) {
      const { name, args } = functionCallPart.functionCall;

      const tool = availableTools[name];
      const result = await tool(args);

      // 1️⃣ push model functionCall
      History.push({
        role: "model",
        parts: [functionCallPart],
      });

      // 2️⃣ push user functionResponse (VERY IMPORTANT)
      History.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name,
              response: { result },
            },
          },
        ],
      });

    } else {
      // ✅ CASE 2: Normal text response
      const text = parts[0].text;
      console.log(text);

      History.push({
        role: "model",
        parts: [{ text }],
      });
      break;
    }
  }
}

async function main(){
    console.log("I am a Cursor: let's cretae a website");
  const userProblem = readlineSync.question("Ask me anything--> ");
  await runAgent(userProblem);
  main();
}

//  const models = await ai.models.list();
// console.log(models);

// lllm kya karega  --- 1) function ko call karna 2) kya ragument pass karna hai 
main();
