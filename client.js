// -------------------- SOCKET INIT --------------------
const socket = io();
let joined = false;
const chat = document.getElementById("chat");
const msgInput = document.getElementById("msgInput");
const typingDiv = document.getElementById("typing");
const statusSpan = document.getElementById("status");
const videoGrid = document.getElementById("videoGrid");
let peer, localStream;

// -------------------- EMOJIS --------------------
const emojis = ["😀","😂","😍","🥰","😎","😭","😡","👍","🙏","💖","🎉","🔥","🤔"];
const emojiPicker = document.getElementById("emojiPicker");
function showEmojiPicker(){
    emojiPicker.innerHTML="";
    emojis.forEach(e=>{
        const span=document.createElement("span");
        span.innerText=e;
        span.onclick=()=>{msgInput.value+=e; emojiPicker.style.display="none";}
        emojiPicker.appendChild(span);
    });
    emojiPicker.style.display=emojiPicker.style.display==="flex"?"none":"flex";
}

// -------------------- JOIN ROOM --------------------
function joinRoom() {
    const room = document.getElementById("roomInput").value.trim();
    if(!room) return;
    socket.emit("join-room", room);
    document.getElementById("joinBox").style.display = "none";
    joined = true;
    populateFakeGrid();
}

// -------------------- FAKE YOUTUBE GRID --------------------
function populateFakeGrid() {
    for(let i=0;i<12;i++){
        const div=document.createElement("div");
        div.innerText = "Thumbnail "+(i+1);
        videoGrid.appendChild(div);
    }
}

// -------------------- ADD TEXT MESSAGE --------------------
function addMessage(sender,text,me,id=null,seen=false){
    const div=document.createElement("div");
    div.className="msg "+(me?"me":"other");
    if(id) div.dataset.id=id;

    const senderDiv=document.createElement("div");
    senderDiv.className="sender";
    senderDiv.innerText=me?"Me":"Love";

    const textDiv=document.createElement("div");
    textDiv.innerText=text;

    const timeDiv=document.createElement("div");
    timeDiv.className="time";
    const now=new Date();
    timeDiv.innerText = now.getHours().toString().padStart(2,"0")+":"+now.getMinutes().toString().padStart(2,"0");

    if(me){
        const delBtn=document.createElement("span");
        delBtn.innerText="❌";
        delBtn.onclick=()=>div.remove();
        timeDiv.appendChild(delBtn);

        const editBtn=document.createElement("span");
        editBtn.innerText="✏️";
        editBtn.style.cursor="pointer";
        editBtn.style.marginLeft="6px";
        editBtn.onclick=()=>{
            const newText=prompt("Edit your message:",textDiv.innerText);
            if(newText){
                textDiv.innerText=newText;
                socket.emit("edit-message",{id,text:newText});
            }
        };
        timeDiv.appendChild(editBtn);
    }

    if(!me){
        const tick=document.createElement("span");
        tick.innerText = seen?"✓✓":"✓";
        tick.style.marginLeft="6px";
        timeDiv.appendChild(tick);
    }

    div.appendChild(senderDiv);
    div.appendChild(textDiv);
    div.appendChild(timeDiv);

    chat.appendChild(div);
    chat.scrollTop=chat.scrollHeight;
}

// -------------------- SEND MESSAGE --------------------
function sendMessage(){
    if(!joined) return;
    const text = msgInput.value.trim();
    if(!text) return;
    const msgId = Date.now();
    addMessage("Me", text, true, msgId, true);
    socket.emit("chat-message", {text,id:msgId});
    msgInput.value="";
    socket.emit("stop-typing");
}

// -------------------- RECEIVE MESSAGE --------------------
socket.on("chat-message", data=>{
    addMessage("Love",data.text,false,data.id,true);
    socket.emit("message-seen",data.id);
});

// -------------------- MEDIA MESSAGE --------------------
function sendMedia(dataURL,type){
    const msgId = Date.now();
    addMediaMessage("Me",dataURL,type,true,msgId,true);
    socket.emit("chat-media",{dataURL,type,id:msgId});
}
function addMediaMessage(sender,dataURL,type,me,id,seen=false){
    const div=document.createElement("div");
    div.className="msg "+(me?"me":"other");
    div.dataset.id=id;

    const senderDiv=document.createElement("div");
    senderDiv.className="sender";
    senderDiv.innerText=me?"Me":"Love";

    let media;
    if(type.indexOf("image")!==-1){
        media=document.createElement("img");
        media.src=dataURL;
    } else if(type.indexOf("video")!==-1){
        media=document.createElement("video");
        media.src=dataURL;
        media.controls=true;
    }

    const timeDiv=document.createElement("div");
    timeDiv.className="time";
    const now = new Date();
    timeDiv.innerText = now.getHours().toString().padStart(2,"0")+":"+now.getMinutes().toString().padStart(2,"0");

    if(me){
        const delBtn=document.createElement("span");
        delBtn.innerText="❌";
        delBtn.onclick=()=>div.remove();
        timeDiv.appendChild(delBtn);
    } else {
        const tick=document.createElement("span");
        tick.innerText = seen?"✓✓":"✓";
        tick.style.marginLeft="6px";
        timeDiv.appendChild(tick);
    }

    div.appendChild(senderDiv);
    div.appendChild(media);
    div.appendChild(timeDiv);

    chat.appendChild(div);
    chat.scrollTop=chat.scrollHeight;
}
socket.on("chat-media",data=>{
    addMediaMessage("Love", data.dataURL, data.type, false, data.id, true);
    socket.emit("message-seen",data.id); // auto seen for media
});

// -------------------- TYPING --------------------
let t;
msgInput.addEventListener("input",()=>{
    if(!joined) return;
    socket.emit("typing");
    clearTimeout(t);
    t=setTimeout(()=>socket.emit("stop-typing"),800);
});
socket.on("typing",()=>typingDiv.innerText="typing...");
socket.on("stop-typing",()=>typingDiv.innerText="");

// -------------------- ONLINE STATUS --------------------
// -------------------- ONLINE STATUS --------------------
function setOnline(isOnline){
    const dot = document.getElementById("statusDot");
    const statusText = document.getElementById("status");
    if(isOnline){
        dot.style.backgroundColor="green";
        statusText.innerText="online";
    } else {
        dot.style.backgroundColor="red";
        statusText.innerText="offline";
    }
}

// Listen for server events
socket.on("user-online",()=>setOnline(true));
socket.on("user-offline",()=>setOnline(false));


// -------------------- PASTE IMAGE/VIDEO --------------------
msgInput.addEventListener("paste",(e)=>{
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for(let item of items){
        if(item.type.indexOf("image")!==-1 || item.type.indexOf("video")!==-1){
            const file = item.getAsFile();
            const reader = new FileReader();
            reader.onload = event => sendMedia(event.target.result, file.type);
            reader.readAsDataURL(file);
        }
    }
});

// -------------------- DRAG & DROP --------------------
chat.addEventListener("dragover", e => e.preventDefault());
chat.addEventListener("drop", e => {
    e.preventDefault();
    if(!joined) return;
    const files = e.dataTransfer.files;
    for(let file of files){
        if(file.type.indexOf("image")!==-1 || file.type.indexOf("video")!==-1){
            const reader = new FileReader();
            reader.onload = event => sendMedia(event.target.result, file.type);
            reader.readAsDataURL(file);
        }
    }
});

// -------------------- SWITCH VIEW --------------------
let chatVisible=true;
function switchView(){
    chatVisible=!chatVisible;
    document.getElementById("chatView").style.display=chatVisible?"flex":"none";
}

// -------------------- VIDEO / VOICE CALL --------------------
function createPeer(){
    peer = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    peer.onicecandidate = e => { if(e.candidate) socket.emit("ice-candidate", e.candidate); };
    peer.ontrack = e => { document.getElementById("remoteVideo").srcObject = e.streams[0]; };
}
async function startVideoCall(){
    localStream = await navigator.mediaDevices.getUserMedia({video:true,audio:true});
    document.getElementById("localVideo").srcObject = localStream;
    document.getElementById("callScreen").style.display="flex";
    createPeer();
    localStream.getTracks().forEach(t=>peer.addTrack(t,localStream));
    const offer=await peer.createOffer();
    await peer.setLocalDescription(offer);
    socket.emit("offer",offer);
}
async function startVoiceCall(){
    localStream = await navigator.mediaDevices.getUserMedia({video:false,audio:true});
    document.getElementById("callScreen").style.display="flex";
    createPeer();
    localStream.getTracks().forEach(t=>peer.addTrack(t,localStream));
    const offer=await peer.createOffer();
    await peer.setLocalDescription(offer);
    socket.emit("offer",offer);
}
socket.on("offer",async offer=>{
    document.getElementById("callScreen").style.display="flex";
    localStream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
    document.getElementById("localVideo").srcObject=localStream;
    createPeer();
    localStream.getTracks().forEach(t=>peer.addTrack(t,localStream));
    await peer.setRemoteDescription(offer);
    const answer=await peer.createAnswer();
    await peer.setLocalDescription(answer);
    socket.emit("answer",answer);
});
socket.on("answer",async answer=>await peer.setRemoteDescription(answer));
socket.on("ice-candidate",async candidate=>{if(peer) await peer.addIceCandidate(candidate);});
function endCall(){
    if(peer) peer.close();
    if(localStream) localStream.getTracks().forEach(t=>t.stop());
    document.getElementById("callScreen").style.display="none";
}
