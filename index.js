const { Telegraf } = require('telegraf');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const BOT_TOKEN = '8431511831:AAFALrgxoL0ffi2rKUFOB9lQN-YiwE7S4Lc';
const bot = new Telegraf(BOT_TOKEN);

const userDataDir = './user_data';
if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
}

bot.start((ctx) => {
    const welcomeText = `
🎙️ Добро пожаловать в Voice Health Diary!

Я буду помогать вам отслеживать состояние здоровья по голосу.

Каждый день я буду напоминать вам записать голосовой образец:
• Произнесите фразу "три-три-три"
• Пропойте гласный звук "А" на одной ноте
• Сделайте глубокий выдох

Просто отправьте мне голосовое сообщение, и я сохраню его для анализа.
    `;
    ctx.reply(welcomeText);
});

bot.on('voice', async (ctx) => {
    try {
        const userId = ctx.from.id;
        const voice = ctx.message.voice;
        const userDir = path.join(userDataDir, userId.toString());
        
        if (!fs.existsSync(userDir)) {
            fs.mkdirSync(userDir, { recursive: true });
        }

        const fileLink = await ctx.telegram.getFileLink(voice.file_id);
        const fileName = `voice_${Date.now()}.ogg`;
        const filePath = path.join(userDir, fileName);

        const response = await axios({
            method: 'GET',
            url: fileLink.href,
            responseType: 'stream'
        });

        const writer = fs.createWriteStream(filePath);
        response.data.pipe(writer);

        writer.on('finish', () => {
            console.log(`Файл сохранен: ${filePath}`);
            
            const metadata = {
                userId: userId,
                timestamp: new Date().toISOString(),
                duration: voice.duration,
                fileSize: voice.file_size,
                fileName: fileName
            };
            
            const metadataPath = path.join(userDir, 'metadata.json');
            let metadataArray = [];
            
            if (fs.existsSync(metadataPath)) {
                metadataArray = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
            }
            
            metadataArray.push(metadata);
            fs.writeFileSync(metadataPath, JSON.stringify(metadataArray, null, 2));
            
            ctx.reply(`✅ Голосовое сообщение сохранено! 
            📊 Длительность: ${voice.duration} сек.
            📅 Дата: ${new Date().toLocaleString('ru-RU')}`);
        });

        writer.on('error', (error) => {
            console.error('Ошибка при сохранении файла:', error);
            ctx.reply('❌ Произошла ошибка при сохранении файла.');
        });

    } catch (error) {
        console.error('Ошибка:', error);
        ctx.reply('❌ Произошла ошибка при обработке голосового сообщения.');
    }
});

bot.on('text', (ctx) => {
    ctx.reply('Отправьте мне голосовое сообщение для анализа. Используйте команду /start для справки.');
});

bot.launch().then(() => {
    console.log('🤖 Бот запущен!');
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));