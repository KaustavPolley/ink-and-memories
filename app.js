(() => {
  const $ = (id) => document.getElementById(id);
  const feed = $("feed");
  $("year").textContent = new Date().getFullYear();

  if (!window.supabase || !window.SUPABASE_URL || window.SUPABASE_URL.startsWith("YOUR_")) {
    feed.innerHTML = '<div class="empty-state">Your album is almost ready.<br><small>Connect your Supabase project in config.js to begin.</small></div>';
    $("loginButton").disabled = true;
    return;
  }

  const db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  let isAdmin = false;
  let editingPost = null;
  let selectedFiles = [];
  const likedKey = "ink-memories-liked-posts";
  const visitorKey = "ink-memories-visitor";
  const visitorId = localStorage.getItem(visitorKey) || crypto.randomUUID();
  localStorage.setItem(visitorKey, visitorId);
  const likedPosts = new Set(JSON.parse(localStorage.getItem(likedKey) || "[]"));

  const escapeHTML = (s = "") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateLabel = (value) => new Date(value).toLocaleDateString(undefined, {day:"numeric",month:"long",year:"numeric"});
  const message = (id, text) => { $(id).textContent = text || ""; };

  async function refreshAdmin() {
    const { data } = await db.auth.getSession();
    const user = data.session?.user;
    isAdmin = !!user && user.email === (window.ADMIN_EMAIL || "").toLowerCase();
    $("loginButton").classList.toggle("hidden", isAdmin);
    $("newPostButton").classList.toggle("hidden", !isAdmin);
    $("logoutButton").classList.toggle("hidden", !isAdmin);
  }

  async function loadFeed() {
    const { data: posts, error } = await db.from("posts").select("*").order("created_at", {ascending:false});
    if (error) { feed.innerHTML = `<div class="empty-state">Couldn't load the album: ${escapeHTML(error.message)}</div>`; return; }
    if (!posts?.length) { feed.innerHTML = '<div class="empty-state">No photographs here just yet.<br><small>The first memory is waiting to be posted.</small></div>'; return; }
    const { data: likes } = await db.from("likes").select("post_id");
    const counts = {};
    (likes || []).forEach(x => counts[x.post_id] = (counts[x.post_id] || 0) + 1);
    const { data: comments } = await db.from("comments").select("*").order("created_at", {ascending:true});
    const commentsByPost = {};
    (comments || []).forEach(c => (commentsByPost[c.post_id] ||= []).push(c));
    feed.innerHTML = posts.map(post => renderPost(post, counts[post.id] || 0, commentsByPost[post.id] || [])).join("");
    attachPostEvents(posts);
  }

  function renderPost(post, likeCount, comments) {
    const photos = Array.isArray(post.photos) ? post.photos : [];
    const liked = likedPosts.has(post.id);
    const commentsHTML = comments.map(c => `<p class="comment"><strong>${escapeHTML(c.display_name || "Visitor")}</strong>${escapeHTML(c.body)}</p>`).join("");
    return `<article class="post" data-post="${post.id}">
      <div class="post-head"><div class="post-author"><div class="avatar">i</div><div><div class="author-name">ink & memories</div><div class="post-date">${dateLabel(post.created_at)}</div></div></div>
      ${isAdmin ? `<button class="post-menu" data-edit="${post.id}" aria-label="Edit post">···</button>` : ""}</div>
      <div class="photo-frame" data-gallery="${post.id}">
        <img src="${escapeHTML(photos[0] || "")}" alt="Photograph from Ink and Memories" loading="lazy">
        ${photos.length > 1 ? `<span class="photo-count">1 / ${photos.length}</span><button class="carousel-arrow prev" data-prev="${post.id}">‹</button><button class="carousel-arrow next" data-next="${post.id}">›</button>` : ""}
      </div>
      ${photos.length > 1 ? `<div class="dots">${photos.map((_,i)=>`<span class="dot ${i===0?"active":""}" data-dot="${post.id}" data-index="${i}"></span>`).join("")}</div>` : ""}
      <div class="post-content"><div class="post-actions"><button class="action-button ${liked?"liked":""}" data-like="${post.id}" aria-label="Like">${liked?"♥":"♡"}</button><button class="action-button" data-focus-comment="${post.id}" aria-label="Comment">♡</button><span class="like-count">${likeCount} ${likeCount===1?"like":"likes"}</span></div>
      ${post.caption ? `<div class="caption"><strong>ink & memories</strong>${escapeHTML(post.caption)}</div>` : ""}
      <div class="comments">${commentsHTML}<form class="comment-form" data-comment-form="${post.id}"><input name="comment" maxlength="1000" placeholder="Add a comment…" required><button type="submit">Post</button></form></div>
      </div></article>`;
  }

  function attachPostEvents(posts) {
    feed.querySelectorAll("[data-like]").forEach(btn => btn.addEventListener("click", async () => {
      const id = btn.dataset.like;
      if (likedPosts.has(id)) {
        const { error } = await db.from("likes").delete().eq("post_id", id).eq("visitor_id", visitorId);
        if (!error) { likedPosts.delete(id); localStorage.setItem(likedKey, JSON.stringify([...likedPosts])); loadFeed(); }
      } else {
        const { error } = await db.from("likes").insert({post_id:id, visitor_id:visitorId});
        if (!error) { likedPosts.add(id); localStorage.setItem(likedKey, JSON.stringify([...likedPosts])); loadFeed(); }
      }
    }));
    feed.querySelectorAll("[data-comment-form]").forEach(form => form.addEventListener("submit", async e => {
      e.preventDefault();
      const body = form.elements.comment.value.trim();
      if (!body) return;
      const { error } = await db.from("comments").insert({post_id:form.dataset.commentForm, body, display_name:"Visitor"});
      if (error) alert(error.message); else loadFeed();
    }));
    feed.querySelectorAll("[data-focus-comment]").forEach(btn => btn.addEventListener("click", () => {
      const input = feed.querySelector(`[data-comment-form="${btn.dataset.focusComment}"] input`);
      input?.focus();
    }));
    feed.querySelectorAll("[data-next], [data-prev], [data-dot]").forEach(el => el.addEventListener("click", () => {
      const id = el.dataset.next || el.dataset.prev || el.dataset.dot;
      const post = posts.find(p => p.id === id); if (!post) return;
      const frame = feed.querySelector(`[data-gallery="${id}"]`);
      const img = frame.querySelector("img");
      const current = Math.max(0, post.photos.indexOf(img.dataset.current || post.photos[0]));
      let next = el.dataset.next ? (current+1)%post.photos.length : el.dataset.prev ? (current-1+post.photos.length)%post.photos.length : Number(el.dataset.index);
      img.src = post.photos[next]; img.dataset.current = post.photos[next];
      const count = frame.querySelector(".photo-count"); if (count) count.textContent = `${next+1} / ${post.photos.length}`;
      frame.parentElement.querySelectorAll(".dot").forEach((d,i)=>d.classList.toggle("active",i===next));
    }));
    feed.querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => openEdit(posts.find(p=>p.id===btn.dataset.edit))));
  }

  function openEdit(post) {
    if (!post) return;
    editingPost = post;
    selectedFiles = [];
    $("postDialogTitle").textContent = "Edit your post";
    $("captionInput").value = post.caption || "";
    $("previewStrip").innerHTML = (post.photos || []).map(src=>`<img src="${escapeHTML(src)}">`).join("");
    $("publishButton").textContent = "Save changes";
    if (!$("deletePostButton")) {
      const del = document.createElement("button"); del.type="button"; del.id="deletePostButton"; del.className="quiet-button full"; del.textContent="Delete post";
      $("publishButton").after(del);
      del.addEventListener("click", async () => {
        if (!confirm("Delete this post permanently?")) return;
        const { error } = await db.from("posts").delete().eq("id", editingPost.id);
        if (error) alert(error.message); else { $("postDialog").close(); loadFeed(); }
      });
    }
    $("postDialog").showModal();
  }

  $("loginButton").addEventListener("click", () => $("loginDialog").showModal());
  $("newPostButton").addEventListener("click", () => {
    editingPost=null; selectedFiles=[]; $("postForm").reset(); $("previewStrip").innerHTML="";
    $("postDialogTitle").textContent="Create a post"; $("publishButton").textContent="Publish post";
    $("deletePostButton")?.remove(); message("postMessage","");
    $("postDialog").showModal();
  });
  $("logoutButton").addEventListener("click", async () => { await db.auth.signOut(); await refreshAdmin(); loadFeed(); });
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));

  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault(); message("loginMessage","Signing in…");
    const {error} = await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
    if (error) message("loginMessage",error.message);
    else { $("loginDialog").close(); await refreshAdmin(); loadFeed(); }
  });

  $("photoInput").addEventListener("change", e => {
    selectedFiles = [...e.target.files];
    $("previewStrip").innerHTML="";
    selectedFiles.forEach(file => { const img=document.createElement("img"); img.src=URL.createObjectURL(file); $("previewStrip").append(img); });
  });

  $("postForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!isAdmin) return message("postMessage","Please sign in as the site owner.");
    const button=$("publishButton"); button.disabled=true; message("postMessage","Uploading photographs…");
    try {
      let photos = editingPost ? [...editingPost.photos] : [];
      for (const file of selectedFiles) {
        const safeName = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
        const {error:uploadError} = await db.storage.from("post-photos").upload(safeName,file,{upsert:false});
        if (uploadError) throw uploadError;
        const {data} = db.storage.from("post-photos").getPublicUrl(safeName);
        photos.push(data.publicUrl);
      }
      if (!photos.length) throw new Error("Please choose at least one photograph.");
      const payload={photos,caption:$("captionInput").value.trim()};
      const result = editingPost
        ? await db.from("posts").update(payload).eq("id",editingPost.id)
        : await db.from("posts").insert(payload);
      if (result.error) throw result.error;
      $("postDialog").close(); $("postForm").reset(); $("previewStrip").innerHTML="";
      editingPost=null; selectedFiles=[]; await loadFeed();
    } catch(err) { message("postMessage",err.message || "Something went wrong."); }
    finally { button.disabled=false; }
  });

  db.auth.onAuthStateChange(async () => { await refreshAdmin(); });
  (async()=>{ await refreshAdmin(); await loadFeed(); })();
})();
