if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  });
}

const bookPages=[...document.querySelectorAll("main > [data-book-page]")];
const bookNavigation=document.getElementById("bookNavigation");
const pageCount=document.getElementById("pageCount");
const progress=document.getElementById("scrollProgress");
let currentPage=0;

function showPage(index){
  if(index<0||index>=bookPages.length) return;
  currentPage=index;
  bookPages.forEach((page,pageIndex)=>{
    const active=pageIndex===index;
    page.classList.toggle("hidden",!active);
    page.setAttribute("aria-hidden",String(!active));
  });
  bookNavigation.classList.toggle("hidden",index===0);
  musicButton.classList.toggle("hidden",index!==1);
  pageCount.textContent=`Page ${index} of ${bookPages.length-1}`;
  const previousButton=document.getElementById("previousPage");
  const nextButton=document.getElementById("nextPage");
  previousButton.disabled=index<=1;
  nextButton.textContent=index===bookPages.length-1?"↺":"→";
  nextButton.disabled=bookPages[index].id==="birthdayCake"&&!candlesExtinguished;
  progress.style.width=`${index/(bookPages.length-1)*100}%`;
}

document.getElementById("previousPage").addEventListener("click",()=>showPage(currentPage-1));
document.getElementById("nextPage").addEventListener("click",()=>{
  if(currentPage===bookPages.length-1){
    stopBirthdayMelody();
    currentTrack="none";
    wishReady=false;
    candlesExtinguished=false;
    cakeStage.classList.remove("candles-out");
    candleButton.disabled=true;
    candleButton.textContent="Make a wish";
    candleInstruction.textContent="Happy birthday to you...";
    updateMusicButton(false,"Music: off");
    showPage(0);
    return;
  }
  showPage(currentPage+1);
});

document.addEventListener("keydown",event=>{
  if(lightbox.classList.contains("open")) return;
  if(event.key==="ArrowRight"&&currentPage>0) showPage(Math.min(currentPage+1,bookPages.length-1));
  if(event.key==="ArrowLeft"&&currentPage>1) showPage(currentPage-1);
});

document.querySelectorAll("figure img").forEach(img=>{
  const addPlaceholder=()=>{
    img.closest("figure")?.classList.add("photo-placeholder");
  };
  img.addEventListener("error",addPlaceholder);
  if(img.complete && img.naturalWidth===0) addPlaceholder();
});

const lightbox=document.getElementById("lightbox");
const lightboxImage=document.getElementById("lightboxImage");
const lightboxCaption=document.getElementById("lightboxCaption");
let lastPhoto=null;

function openLightbox(card){
  const img=card.querySelector("img");
  if(!img || card.classList.contains("photo-placeholder")) return;
  lastPhoto=card;
  lightboxImage.src=img.currentSrc||img.src;
  lightboxImage.alt=img.alt;
  lightboxCaption.textContent=card.dataset.caption||img.alt;
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden","false");
  document.body.classList.add("modal-open");
  document.getElementById("lightboxClose").focus();
}

document.querySelectorAll(".photo-card").forEach(card=>{
  card.addEventListener("click",()=>openLightbox(card));
  card.addEventListener("keydown",event=>{
    if(event.key==="Enter"||event.key===" ") openLightbox(card);
  });
  card.setAttribute("tabindex","0");
});

function closeLightbox(){
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden","true");
  document.body.classList.remove("modal-open");
  lastPhoto?.focus();
}
document.getElementById("lightboxClose").addEventListener("click",closeLightbox);
lightbox.addEventListener("click",event=>{ if(event.target===lightbox) closeLightbox(); });
document.addEventListener("keydown",event=>{ if(event.key==="Escape"&&lightbox.classList.contains("open")) closeLightbox(); });

const musicButton=document.getElementById("musicToggle");
let audioContext=null;
let masterGain=null;
let birthdayTimers=[];
let currentTrack="none";
let wishReady=false;
let candlesExtinguished=false;
let holdTimer=null;
let microphoneRequested=false;

const happyBirthdayNotes=[
  [392,.28],[392,.28],[440,.56],[392,.56],[523,.56],[494,.95],
  [392,.28],[392,.28],[440,.56],[392,.56],[587,.56],[523,.95],
  [392,.28],[392,.28],[784,.56],[659,.56],[523,.56],[494,.56],[440,.95],
  [698,.28],[698,.28],[659,.56],[523,.56],[587,.56],[523,.95]
];

function ensureAudio(){
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass) return null;
  if(!audioContext){
    audioContext=new AudioContextClass();
    masterGain=audioContext.createGain();
    masterGain.gain.value=.08;
    masterGain.connect(audioContext.destination);
  }
  audioContext.resume().catch(error=>console.error("Could not start birthday audio.",error));
  return audioContext;
}

function playSoftTone(frequency,duration=.8){
  if(!ensureAudio()) return;
  const oscillator=audioContext.createOscillator();
  const overtone=audioContext.createOscillator();
  const gain=audioContext.createGain();
  const overtoneGain=audioContext.createGain();
  oscillator.type="triangle";
  overtone.type="sine";
  oscillator.frequency.value=frequency;
  overtone.frequency.value=frequency*2;
  gain.gain.setValueAtTime(.0001,audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.8,audioContext.currentTime+.08);
  gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+duration);
  overtoneGain.gain.setValueAtTime(.0001,audioContext.currentTime);
  overtoneGain.gain.exponentialRampToValueAtTime(.12,audioContext.currentTime+.08);
  overtoneGain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+duration);
  oscillator.connect(gain).connect(masterGain);
  overtone.connect(overtoneGain).connect(masterGain);
  oscillator.start();
  oscillator.stop(audioContext.currentTime+duration+.05);
  overtone.start();
  overtone.stop(audioContext.currentTime+duration+.05);
}

function stopBirthdayMelody(){
  birthdayTimers.forEach(timer=>clearTimeout(timer));
  birthdayTimers=[];
}

function enableWish(){
  if(candlesExtinguished) return;
  wishReady=true;
  candleInstruction.textContent="Make a wish. Tap to allow the mic and blow, or press and hold.";
  candleButton.textContent="Make a wish";
  candleButton.disabled=false;
}

function playBirthdayMelody(){
  stopBirthdayMelody();
  if(!ensureAudio()){
    candleInstruction.textContent="Sound is unavailable. You can still make a wish.";
    enableWish();
    return;
  }
  masterGain.gain.cancelScheduledValues(audioContext.currentTime);
  masterGain.gain.setValueAtTime(.08,audioContext.currentTime);
  currentTrack="birthday";
  updateMusicButton(true,"Happy Birthday");
  let elapsed=0;
  happyBirthdayNotes.forEach(([frequency,duration])=>{
    birthdayTimers.push(window.setTimeout(()=>{
      playSoftTone(frequency,duration*.95);
    },elapsed*1000));
    elapsed+=duration+.08;
  });
  birthdayTimers.push(window.setTimeout(()=>{
    birthdayTimers=[];
    currentTrack="none";
    updateMusicButton(false,"Play again");
    enableWish();
  },elapsed*1000));
}

function updateMusicButton(playing,label){
  musicButton.setAttribute("aria-pressed",String(playing));
  musicButton.querySelector("span").textContent=label||"Music: on";
  musicButton.classList.toggle("playing",playing);
  musicButton.setAttribute("aria-label",playing?"Pause music":"Play music");
}

musicButton.addEventListener("click",()=>{
  if(candlesExtinguished) return;
  if(currentTrack==="birthday"){
    stopBirthdayMelody();
    masterGain.gain.setTargetAtTime(.0001,audioContext.currentTime,.05);
    updateMusicButton(false,"Music: off");
    currentTrack="none";
    return;
  }
  playBirthdayMelody();
});

const cakeStage=document.getElementById("cakeStage");
const candleButton=document.getElementById("candleButton");
const candleInstruction=document.getElementById("candleInstruction");

function extinguishCandles(){
  if(candlesExtinguished) return;
  candlesExtinguished=true;
  clearTimeout(holdTimer);
  holdTimer=null;
  cakeStage.classList.add("candles-out");
  candleInstruction.textContent="The candles are out. May your wish find its way to you.";
  candleButton.textContent="Wish made";
  candleButton.classList.remove("holding");
  candleButton.disabled=true;

  if(audioContext&&masterGain){
    stopBirthdayMelody();
    masterGain.gain.cancelScheduledValues(audioContext.currentTime);
    masterGain.gain.setValueAtTime(masterGain.gain.value,audioContext.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+1.2);
  }
  window.setTimeout(()=>showPage(2),1500);
}

function startHold(){
  if(candlesExtinguished||!wishReady) return;
  candleButton.classList.add("holding");
  candleInstruction.textContent="Keep holding to blow out the candles...";
  holdTimer=window.setTimeout(extinguishCandles,1100);
}

function stopHold(){
  if(candlesExtinguished||!wishReady) return;
  clearTimeout(holdTimer);
  holdTimer=null;
  candleButton.classList.remove("holding");
  candleInstruction.textContent="Make a wish. Tap to allow the mic and blow, or press and hold.";
}

candleButton.addEventListener("pointerdown",event=>{
  event.preventDefault();
  startHold();
  if(wishReady&&!candlesExtinguished) tryMicrophone();
});
candleButton.addEventListener("pointerup",stopHold);
candleButton.addEventListener("pointercancel",stopHold);
candleButton.addEventListener("pointerleave",stopHold);
candleButton.addEventListener("keydown",event=>{
  if((event.key==="Enter"||event.key===" ")&&!holdTimer) startHold();
});
candleButton.addEventListener("keyup",event=>{
  if(event.key==="Enter"||event.key===" ") stopHold();
});

document.getElementById("envelopeButton").addEventListener("click",event=>{
  const envelope=event.currentTarget;
  musicButton.classList.remove("hidden");
  envelope.classList.add("opened");
  envelope.setAttribute("aria-expanded","true");
  playBirthdayMelody();
  window.setTimeout(()=>{
    showPage(1);
  },350);
});

document.getElementById("beginButton").addEventListener("click",()=>showPage(currentPage+1));

const dreamBook=document.getElementById("dreamBook");
dreamBook.addEventListener("click",()=>{
  const open=dreamBook.classList.toggle("open");
  dreamBook.setAttribute("aria-expanded",String(open));
});

const apfoEnvelope=document.getElementById("apfoEnvelope");
apfoEnvelope.addEventListener("click",()=>{
  const open=apfoEnvelope.classList.toggle("open");
  apfoEnvelope.setAttribute("aria-expanded",String(open));
  document.getElementById("apfoLetter").classList.toggle("open",open);
});

async function tryMicrophone(){
  if(microphoneRequested) return;
  if(!navigator.mediaDevices?.getUserMedia){
    candleInstruction.textContent="Microphone access is unavailable. Press and hold to blow out the candles.";
    return;
  }
  microphoneRequested=true;
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass) throw new Error("Audio recording is not supported in this browser.");
    const context=new AudioContextClass();
    const source=context.createMediaStreamSource(stream);
    const analyser=context.createAnalyser();
    analyser.fftSize=512;
    source.connect(analyser);
    const values=new Uint8Array(analyser.frequencyBinCount);
    const detect=()=>{
      if(candlesExtinguished){
        stream.getTracks().forEach(track=>track.stop());
        context.close().catch(error=>console.error("Could not close the microphone audio context.",error));
        return;
      }
      analyser.getByteFrequencyData(values);
      const average=values.reduce((sum,value)=>sum+value,0)/values.length;
      if(average>42) extinguishCandles();
      window.requestAnimationFrame(detect);
    };
    detect();
  }catch(error){
    console.error("Could not access the microphone for blowing out the candles.",error);
    candleInstruction.textContent="Microphone access is unavailable. Press and hold to blow out the candles.";
  }
}

showPage(0);
