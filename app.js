/* CHOSEEY — colour matching, garment details and reference-photo AI preview */
function initChoosey() {
  "use strict";

  const API = "https://choosey-updated-backend.onrender.com"
  const palette = [
    {name:"Black",hex:"#17191F"},{name:"White",hex:"#F1F0E9"},
    {name:"Navy",hex:"#243B64"},{name:"Sky Blue",hex:"#75C9E8"},
    {name:"Olive",hex:"#687343"},{name:"Beige",hex:"#D6BD91"},
    {name:"Grey",hex:"#858B98"},{name:"Maroon",hex:"#80364B"},
    {name:"Brown",hex:"#80563E"},{name:"Pink",hex:"#E9A9B9"},
    {name:"Lavender",hex:"#A99BD5"},{name:"Green",hex:"#285B48"},
    {name:"Red",hex:"#C9444C"},{name:"Cream",hex:"#EEE0BD"}
  ];
  const pairs = {
    Black:["White","Beige","Grey"], White:["Navy","Black","Olive"],
    Navy:["White","Beige","Grey"], "Sky Blue":["White","Navy","Grey"],
    Olive:["White","Black","Beige"], Beige:["Navy","White","Brown"],
    Grey:["Black","White","Navy"], Maroon:["Black","Cream","Grey"],
    Brown:["Cream","Beige","White"], Pink:["White","Grey","Navy"],
    Lavender:["White","Grey","Black"], Green:["Beige","Cream","Black"],
    Red:["Black","White","Navy"], Cream:["Brown","Olive","Navy"]
  };
  const $ = id => document.getElementById(id);
  const state = {
    photo:null, photoUrl:null, detected:null,
    selected:palette[2], selectedPant:palette[5], skin:"Light", mode:"shirt"
  };
  const color = name => palette.find(p => p.name === name) || palette[5];

  function status(message, type="") {
    const el=$("detectStatus");
    if (!el) return;
    el.textContent=message;
    el.className="status "+type;
    el.classList.remove("hidden");
  }
  function screen(id) {
    ["welcome","studio","results"].forEach(x => $(x)?.classList.toggle("hidden",x!==id));
    window.scrollTo({top:0,behavior:"smooth"});
  }
  $("startBtn")?.addEventListener("click",()=>screen("studio"));
  $("editBtn")?.addEventListener("click",()=>screen("studio"));

  // Upload and preview the original garment photo.
  $("dressPhoto")?.addEventListener("change",e=>{
    const file=e.target.files?.[0];
    if(!file) return;
    if(!file.type.startsWith("image/") || file.size>8*1024*1024){
      status("Choose a JPG, PNG or WEBP image under 8 MB.","error"); e.target.value=""; return;
    }
    state.photo=file; state.detected=null;
    if(state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl=URL.createObjectURL(file);
    $("photoPreview").src=state.photoUrl;
    $("fileName").textContent=file.name;
    $("previewWrap")?.classList.remove("hidden");
    $("detectedCard")?.classList.add("hidden");
    $("detectBtn").disabled=false;
    status("Photo uploaded. You can use this same photo as an AI reference.");
  });
  function removePhoto(){
    state.photo=null; state.detected=null;
    if(state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl=null;
    if($("dressPhoto")) $("dressPhoto").value="";
    $("previewWrap")?.classList.add("hidden");
    $("detectedCard")?.classList.add("hidden");
    if($("detectBtn")) $("detectBtn").disabled=true;
    status("Photo removed. Manual colour selection is still available.");
  }
  $("removePhoto")?.addEventListener("click",removePhoto);

  // Existing OpenCV colour detection is retained.
  $("detectBtn")?.addEventListener("click",async()=>{
    if(!state.photo) return status("Upload a photo first.","error");
    const btn=$("detectBtn"); btn.disabled=true; btn.textContent="Analysing...";
    try{
      const form=new FormData(); form.append("file",state.photo);
      const res=await fetch(`${API}/api/analyze`,{method:"POST",body:form});
      const data=await res.json();
      if(!res.ok) throw Error(data.detail||"Detection failed");
      if(!/^#[0-9a-f]{6}$/i.test(data.hex||"")) throw Error("Invalid colour response");
      state.detected=data;
      $("detectedSwatch").style.background=data.hex;
      $("detectedName").textContent=data.color_name||"Detected colour";
      $("detectedHex").textContent=data.hex.toUpperCase();
      $("confidenceText").textContent=data.confidence_label||"Estimated colour";
      $("detectedCard")?.classList.remove("hidden");
      state.selected=palette.find(p=>p.name===data.nearest_palette_name)||nearest(data.hex);
      renderPalette(); status(data.warning||"Colour detected.");
    }catch(err){ status((err.message||"Detection failed")+" Choose a colour manually.","error"); }
    finally{ btn.disabled=false; btn.textContent="Detect clothing colour ✦"; }
  });
  function nearest(hex){
    const rgb=hex.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
    return palette.reduce((best,p)=>{
      const c=p.hex.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
      const d=rgb.reduce((sum,v,i)=>sum+(v-c[i])**2,0);
      return d<best.d?{p,d}:best;
    },{p:palette[0],d:Infinity}).p;
  }

  // Category tabs and colour palette.
  document.querySelectorAll(".choice-tab").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".choice-tab").forEach(b=>b.classList.remove("active"));
    btn.classList.add("active"); state.mode=btn.dataset.mode;
    $("manualLabel").textContent=state.mode==="pants"?"Choose pant colour":
      state.mode==="both"?"Choose topwear and pant colours":
      `Choose ${state.mode==="tshirt"?"T-shirt":"shirt"} colour`;
    renderPalette();
  }));
  function renderPalette(){
    const el=$("colourPalette"); if(!el)return; el.innerHTML="";
    function grid(which){
      const current=which==="pants"?state.selectedPant:state.selected;
      const wrap=document.createElement("div"); wrap.className="colour-palette";
      palette.forEach(c=>{
        const b=document.createElement("button"); b.type="button";
        b.className="colour-chip"+(current.name===c.name?" selected":"");
        b.style.background=c.hex; b.title=c.name; b.setAttribute("aria-label",c.name);
        b.onclick=()=>{
          if(which==="pants") state.selectedPant=c;
          else {state.selected=c;state.detected=null;$("detectedCard")?.classList.add("hidden");}
          renderPalette();
        };
        wrap.appendChild(b);
      }); return wrap;
    }
    if(state.mode==="both"){
      const a=document.createElement("p");a.className="palette-caption";a.textContent="Topwear colour";el.append(a,grid("top"));
      const b=document.createElement("p");b.className="palette-caption";b.textContent="Pant colour";el.append(b,grid("pants"));
    } else el.appendChild(grid(state.mode==="pants"?"pants":"top"));
    if($("selectedColourName")) $("selectedColourName").textContent=state.selected.name+" / "+state.selectedPant.name;
    if($("selectedDot")) $("selectedDot").style.background=state.selected.hex;
  }
  renderPalette();
  $("clearDetected")?.addEventListener("click",()=>{
    state.detected=null;$("detectedCard")?.classList.add("hidden");status("Manual colour selection active.");
  });
  document.querySelectorAll(".skin-option").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".skin-option").forEach(b=>b.classList.remove("selected"));
    btn.classList.add("selected");state.skin=btn.dataset.skin;
  }));

  function isFormal(){
    const occasion=$("occasion")?.value||"College";
    return occasion==="Office / Interview"||occasion==="Traditional function";
  }
  function selectedPantsType(){
    const chosen=$("pantsType")?.value||"Auto";
    if(chosen!=="Auto") return chosen;
    return isFormal()?"Formal trousers":"Casual pants / jeans";
  }
  function pantsRecommendations(base){
    if(selectedPantsType()==="Formal trousers"){
      const formal=isFormal()? ["Black","Navy","Grey"] : ["Navy","Black","Grey"];
      return formal.map(color).filter(c=>c.name!==base.name).slice(0,3);
    }
    return (pairs[base.name]||pairs.Navy).slice(0,3).map(color);
  }
  function topRecommendations(pant){
    if(selectedPantsType()==="Formal trousers") return ["White","Sky Blue","Cream"].map(color);
    return (pairs[pant.name]||pairs.Navy).slice(0,3).map(color);
  }
  function garmentDetails(){
    return {
      design:$("garmentDesign")?.value||"Plain",
      material:$("garmentMaterial")?.value||"Cotton",
      sleeves:$("garmentSleeves")?.value||"Full sleeves",
      collar:$("garmentCollar")?.value||"Standard shirt collar",
      fit:$("garmentFit")?.value||"Regular fit",
      pantsType:selectedPantsType(),
      formality:isFormal()?"Formal":"Casual"
    };
  }
  function currentOutfit(){
    let top=state.selected,pants=state.selectedPant;
    if(state.mode==="pants"){pants=state.selected;top=topRecommendations(pants)[0]||color("White");}
    else if(state.mode!=="both") pants=pantsRecommendations(state.selected)[0]||color("Black");
    return {top,pants,topType:state.mode==="tshirt"?"T-Shirt":"Shirt",category:state.mode};
  }

  // Prepare a resized reference image so the phone can upload it safely.
  async function photoDataForAI(){
    if(!state.photo) return null;
    const objectUrl=URL.createObjectURL(state.photo);
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=objectUrl;});
      const scale=Math.min(1,480/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL("image/jpeg",0.82);
    } finally { URL.revokeObjectURL(objectUrl); }
  }

  // Recommendations retain the colour match cards and add design/formality context.
  $("recommendBtn")?.addEventListener("click",()=>{
    try{
      const options=[]; const details=garmentDetails();
      if(state.mode==="both") options.push({...currentOutfit(),top:state.selected,pants:state.selectedPant});
      else if(state.mode==="pants") topRecommendations(state.selected).forEach(top=>options.push({top,pants:state.selected,topType:"Shirt",category:"pants"}));
      else pantsRecommendations(state.selected).forEach(pants=>options.push({top:state.selected,pants,topType:state.mode==="tshirt"?"T-Shirt":"Shirt",category:state.mode}));
      $("resultSummary").textContent=`Suggestions for ${state.skin} skin tone · ${$("occasion")?.value||"College"} · ${details.formality.toLowerCase()} pants: ${details.pantsType}.`;
      $("resultsGrid").innerHTML=options.map((o,i)=>`
        <div class="result-card">
          <h3>Option ${i+1}</h3>
          <p><strong>${o.topType}:</strong> ${o.top.name}</p>
          <p><strong>Pants:</strong> ${o.pants.name} · ${details.pantsType}</p>
          <p class="garment-note">${details.design} design · ${details.material} · ${details.fit}</p>
          <div class="option-ai-preview"><div class="ai-image-container">
            <img class="option-ai-image hidden" alt="AI outfit preview">
            <div class="option-ai-placeholder">✨ AI preview will appear here</div>
          </div><button class="btn btn-secondary option-generate-btn" type="button">Generate AI Preview ✦</button><div class="option-ai-status" role="status"></div></div>
        </div>`).join("");
      document.querySelectorAll(".result-card").forEach((card,i)=>card.querySelector(".option-generate-btn").onclick=()=>generateImage(options[i],card,"outfit"));
      screen("results");
    }catch(err){status(err.message||"Could not create recommendations.","error");}
  });

  async function generateImage(outfit,card,mode="outfit"){
    const button=card.querySelector("button");
    const image=card.querySelector("img");
    const placeholder=card.querySelector(".option-ai-placeholder");
    const message=card.querySelector(".option-ai-status");
    const originalText=button.textContent;
    button.disabled=true;button.textContent="Generating...";message.textContent="Creating AI preview. This may take a little time...";
    try{
      const details=garmentDetails();
      const photoData=await photoDataForAI();
      const payload={
        shirt_color:outfit.top.name,pant_color:outfit.pants.name,
        topwear_type:outfit.topType,garment_category:outfit.category||state.mode,
        garment_design:details.design,material:details.material,
        sleeves:details.sleeves,collar:details.collar,fit:details.fit,
        pants_type:details.pantsType,formality:details.formality,
        occasion:$("occasion")?.value||"College",style:$("style")?.value||"balanced",
        mode,photo_data_url:photoData
      };
      const res=await fetch(`${API}/api/generate-image`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
      });
      const data=await res.json();
      if(!res.ok) throw Error(data.detail||"Image generation failed");
      const src=data.image_data_url||data.image_url||data.image;
      if(!src) throw Error("No image was returned by the AI service.");
      image.onload=()=>{image.classList.remove("hidden");placeholder?.classList.add("hidden");message.textContent="AI preview ready. Check the garment details against your original photo.";};
      image.onerror=()=>{message.textContent="The generated image could not be displayed.";};
      image.src=src;button.textContent="Regenerate Preview ✨";
    }catch(err){message.textContent=err.message||"AI preview failed. Please try again.";button.textContent="Try Again ✨";}
    finally{button.disabled=false;if(button.textContent==="Generating...")button.textContent=originalText;}
  }

  // Main preview buttons use the same target IDs as the original app.
  function mainPreviewCard(buttonId,imageId,placeholderId,statusId){
    return {querySelector:selector=>({"button":$(buttonId),"img":$(imageId),".option-ai-placeholder":$(placeholderId),".option-ai-status":$(statusId)}[selector])};
  }
  $("generateModelBtn")?.addEventListener("click",()=>generateImage(currentOutfit(),mainPreviewCard("generateModelBtn","aiModelImage","aiModelPlaceholder","aiModelStatus"),"model"));
  $("generateOutfitBtn")?.addEventListener("click",()=>generateImage(currentOutfit(),mainPreviewCard("generateOutfitBtn","aiOutfitImage","aiOutfitPlaceholder","aiOutfitStatus"),"outfit"));

  // Reset keeps the original welcome/studio flow and clears the photo safely.
  $("startOverBtn")?.addEventListener("click",()=>{
    removePhoto();state.selected=palette[2];state.selectedPant=palette[5];state.skin="Light";state.mode="shirt";
    document.querySelectorAll(".choice-tab").forEach(b=>b.classList.toggle("active",b.dataset.mode==="shirt"));
    document.querySelectorAll(".skin-option").forEach(b=>b.classList.toggle("selected",b.dataset.skin==="Light"));
    ["aiModelImage","aiOutfitImage"].forEach(id=>{$(id).src="";$(id).classList.add("hidden");});
    ["aiModelPlaceholder","aiOutfitPlaceholder"].forEach(id=>$(id)?.classList.remove("hidden"));
    ["aiModelStatus","aiOutfitStatus"].forEach(id=>{if($(id))$(id).textContent="";});
    renderPalette();screen("studio");
  });

  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(console.error));
  }
  console.log("CHOSEEY ready!");
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",initChoosey);
else initChoosey();
