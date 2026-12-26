// Ticket-scoped GLPI article picker, independent of the optional reading styles.
window.superpowersKnowledge = function (showCopySuccess) {
	function normalizeClipboardHtml(content) {
		var container = document.createElement("div");
		container.innerHTML = content;
		var nodes = Array.from(container.childNodes);
		var blockTags = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DETAILS|DIALOG|DIV|DL|FIELDSET|FIGURE|FIGCAPTION|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|UL)$/i;
		for (var index = 1; index < nodes.length - 1; index += 1) {
			var node = nodes[index];
			if (node.nodeType !== Node.TEXT_NODE || !/^\s*$/.test(node.nodeValue)) {
				continue;
			}
			var previous = nodes[index - 1];
			var next = nodes[index + 1];
			if (
				previous.nodeType === Node.ELEMENT_NODE &&
				next.nodeType === Node.ELEMENT_NODE &&
				blockTags.test(previous.tagName) &&
				blockTags.test(next.tagName)
			) {
				node.remove();
			}
		}
		return container.innerHTML;
	}

	// Keep the target local to the picker. Never use TinyMCE's global activeEditor:
	// a different ticket or a private note may have focus when the request returns.
	function insertionTarget(panel) {
		const editor = window.tinymce?.get?.()?.find?.(item => item.initialized && panel?.contains?.(item.getElement()));
		if (!editor) return null;
		const bookmark = editor.selection.getBookmark(2, true);
		const initial = editor.getContent();
		const insert = async content => {
			if (!panel.isConnected || panel.closest('[hidden], [inert]') || !panel.getClientRects().length
				|| editor.removed || !panel.contains(editor.getElement()) || editor.getContent() !== initial) return false;
			const template = document.createElement('template');
			template.innerHTML = content;
			template.content.querySelectorAll('script,style,iframe,object,embed,form,img,video,audio,svg').forEach(node => node.remove());
			// Preserve basic formatting, not active markup, styles or remote resources.
			for (const node of template.content.querySelectorAll('*')) {
				if (!/^(A|B|BLOCKQUOTE|BR|CODE|DIV|EM|H[1-6]|I|LI|OL|P|PRE|STRONG|TABLE|TBODY|TD|TH|THEAD|TR|U|UL)$/.test(node.tagName)) {
					node.replaceWith(...node.childNodes);
					continue;
				}
				for (const name of node.getAttributeNames()) {
					if (node.tagName === 'A' && name === 'href' && /^(https?:|mailto:)/i.test(node.getAttribute(name))) continue;
					node.removeAttribute(name);
				}
			}
			if (!template.content.textContent.trim()) throw new Error('Empty text');
			editor.undoManager.transact(() => {
				editor.focus();
				editor.selection.moveToBookmark(bookmark);
				editor.selection.collapse(false);
				editor.insertContent(template.innerHTML);
			});
			editor.setDirty(true);
			return true;
		};
		// Copy only text from the initiating editor and only on explicit request.
		insert.selection = editor.selection.getContent({format:'text'}).trim();
		insert.draft = editor.getContent({format:'text'}).trim();
		insert.appearance = Object.fromEntries(['skin_url','content_css','language','license_key'].map(key => [key,editor.options.get(key)]));
		return insert;
	}

	function copyKnowledgeArticleContent(content) {
		try {
			if (typeof ClipboardItem !== "function" || !navigator.clipboard?.write) {
				return Promise.reject(new Error("Clipboard API unavailable"));
			}
			var html = normalizeClipboardHtml(content);
			var container = document.createElement("div");
			container.style.cssText = "position:fixed;left:-10000px;white-space:pre-wrap";
			var parsed = new DOMParser().parseFromString(html, "text/html");
			container.append(...parsed.body.childNodes);
			document.body.appendChild(container);
			var plainText = container.innerText;
			container.remove();
			var item = new ClipboardItem({
				"text/html": new Blob([html], { type: "text/html" }),
				"text/plain": new Blob([plainText], {
					type: "text/plain",
				}),
			});
			return navigator.clipboard.write([item]);
		} catch (error) {
			return Promise.reject(error);
		}
	}

	function replaceKnowledgeActionIcons(knowledgeModal) {
		knowledgeModal
			.querySelectorAll(".use-knowbaseitem .ti-check")
			.forEach((icon) => {
				if (!knowledgeModal.superpowersInsert) icon.classList.replace("ti-check", "ti-copy");
			});
	}

	function bindKnowledgeActionIcons(knowledgeModal) {
		replaceKnowledgeActionIcons(knowledgeModal);
		if (knowledgeModal.dataset.superpowersCopyIconsBound) {
			return;
		}
		knowledgeModal.dataset.superpowersCopyIconsBound = "true";
		knowledgeModal.addEventListener("click", (event) => {
			var viewButton = event.target.closest(".view-knowbaseitem");
			if (!viewButton) {
				return;
			}
			window.setTimeout(() => {
				replaceKnowledgeActionIcons(knowledgeModal);
			}, 0);
		});
	}

	function invalidateKnowledgeRequest(knowledgeModal) {
		const requestId = (knowledgeModal.superpowersKnowledgeRequestId || 0) + 1;
		knowledgeModal.superpowersKnowledgeRequestId = requestId;
		const controller = knowledgeModal.superpowersKnowledgeController;
		knowledgeModal.superpowersKnowledgeController = null;
		controller?.abort();
		return requestId;
	}

	function selectKnowledgeArticle(knowledgeModal, itemId) {
		const apply = knowledgeModal.superpowersInsert || copyKnowledgeArticleContent;
		const requestId = invalidateKnowledgeRequest(knowledgeModal);
		const controller = new AbortController();
		knowledgeModal.superpowersKnowledgeController = controller;
		return window
			.fetch(CFG_GLPI.root_doc + "/Knowbase/KnowbaseItem/" + itemId + "/Content", {
				headers: { "X-Requested-With": "XMLHttpRequest" },
				redirect: "error",
				signal: controller.signal,
			})
			.then((response) => {
				if (!response.ok) {
					throw new Error("Unable to load knowledge article");
				}
				return response.text();
			})
			.finally(() => {
				if (knowledgeModal.superpowersKnowledgeController === controller) {
					knowledgeModal.superpowersKnowledgeController = null;
				}
			})
			.then((content) => {
				if (knowledgeModal.superpowersKnowledgeRequestId !== requestId) {
					return false;
				}
				var copyOperation;
				if (knowledgeModal.superpowersKnowledgeCopyQueue) {
					copyOperation = knowledgeModal.superpowersKnowledgeCopyQueue.then(() => {
						if (knowledgeModal.superpowersKnowledgeRequestId !== requestId) {
							return false;
						}
						return apply(content);
					});
				} else {
					copyOperation = apply(content);
				}
				if (typeof copyOperation.finally === "function") {
					knowledgeModal.superpowersKnowledgeCopyQueue = copyOperation.catch(() => {});
				}
				return copyOperation.then((copied) => {
					if (copied === false || knowledgeModal.superpowersKnowledgeRequestId !== requestId) {
						return false;
					}
					bootstrap.Modal.getOrCreateInstance(knowledgeModal).hide();
					return true;
				});
			})
			.catch((error) => {
				if (knowledgeModal.superpowersKnowledgeRequestId !== requestId) {
					return false;
				}
				throw error;
			});
	}

	function preserveModalWhileOpeningKnowledge() {
		if (typeof window.glpi_close_all_dialogs !== "function") {
			return () => {};
		}
		var closeAllDialogs = window.glpi_close_all_dialogs;
		var guardedCloseAllDialogs = () => {};
		window.glpi_close_all_dialogs = guardedCloseAllDialogs;
		return () => {
			if (window.glpi_close_all_dialogs === guardedCloseAllDialogs) {
				window.glpi_close_all_dialogs = closeAllDialogs;
			}
		};
	}
	function bindKnowledgeModal(
		knowledgeModal,
		parentModal,
		copyFailedMessage,
		copySucceededMessage,
	) {
		bindKnowledgeActionIcons(knowledgeModal);

		knowledgeModal.superpowersCopyFailedMessage =
			copyFailedMessage || knowledgeModal.superpowersCopyFailedMessage;
		knowledgeModal.superpowersCopySucceededMessage =
			copySucceededMessage ||
			knowledgeModal.superpowersCopySucceededMessage ||
			(window.SuperpowersTranslate || (text => text))("Text copied");
		knowledgeModal.superpowersParentModal = parentModal;
		invalidateKnowledgeRequest(knowledgeModal);
		if (knowledgeModal.dataset.superpowersBound) {
			return;
		}
		knowledgeModal.dataset.superpowersBound = "true";
		knowledgeModal.addEventListener(
			"click",
			(event) => {
				var useButton = event.target.closest(".use-knowbaseitem");
				if (!useButton) {
					return;
				}
				var item = useButton.closest(".list-group-item");
				var itemId =
					useButton.dataset.knowbaseitemId ||
					(item ? item.dataset.knowbaseitemId : "");
				event.preventDefault();
				event.stopImmediatePropagation();
				if (itemId) {
					selectKnowledgeArticle(knowledgeModal, itemId)
						.then((copied) => {
							if (copied && !knowledgeModal.superpowersInsert && knowledgeModal.superpowersCopySucceededMessage) {
								showCopySuccess(knowledgeModal.superpowersCopySucceededMessage);
							}
						})
						.catch(() => {
							window.alert(knowledgeModal.superpowersCopyFailedMessage);
						});
				} else {
					bootstrap.Modal.getOrCreateInstance(knowledgeModal).hide();
				}
			},
			true,
		);
		knowledgeModal.addEventListener("hide.bs.modal", (event) => {
			if (event.target !== knowledgeModal) return;
			// Bootstrap finishes the fade later. Wait only for possible hide vetoes.
			var requestId = knowledgeModal.superpowersKnowledgeRequestId;
			queueMicrotask(() => {
				if (!event.defaultPrevented && knowledgeModal.superpowersKnowledgeRequestId === requestId) {
					invalidateKnowledgeRequest(knowledgeModal);
				}
			});
		});
		knowledgeModal.addEventListener(
			"hidden.bs.modal",
			(event) => {
				if (event.target !== knowledgeModal) {
					return;
				}
				invalidateKnowledgeRequest(knowledgeModal);
				window.setTimeout(() => {
					if (knowledgeModal.superpowersParentModal?.matches(".modal.show")) {
						document.body.classList.add("modal-open");
					}
				}, 100);
			},
			true,
		);
	}
	function bindEmailKnowledge(form) {
		var button = form.querySelector("[data-superpowers-email-knowledge]");
		if (!button || button.dataset.superpowersBound) {
			return;
		}
		button.dataset.superpowersBound = "true";
		button.addEventListener("click", () => {
			if (button.dataset.superpowersOpening) {
				return;
			}
			button.dataset.superpowersOpening = "true";
			const insert = insertionTarget(form);
			var parentModal = form.closest(".modal");
			var restoreDialogClosing = parentModal
				? preserveModalWhileOpeningKnowledge(parentModal)
				: () => {};
			window.glpi_ajax_dialog({
				id: "modal_search_knowbaseitem",
				modalclass: "modal-xl",
				title: button.textContent.trim(),
				url:
					CFG_GLPI.root_doc +
					"/Knowbase/KnowbaseItem/Search/Ticket/" +
					form.querySelector('[name="tickets_id"]').value,
			});
			var attempts = 0;
			var bindModal = () => {
				var knowledgeModal = document.getElementById(
					"modal_search_knowbaseitem",
				);
				if (!knowledgeModal && attempts++ < 24) {
					window.setTimeout(bindModal, 100);
					return;
				}
				delete button.dataset.superpowersOpening;
				restoreDialogClosing();
				if (knowledgeModal) {
					knowledgeModal.superpowersInsert = insert;
					var delivery = form.closest("[data-superpowers-delivery]");
					bindKnowledgeModal(
						knowledgeModal,
						parentModal,
						delivery?.dataset.knowledgeCopyFailed,
						delivery?.dataset.knowledgeCopySucceeded,
					);
				}
			};
			bindModal();
		});
	}

	function bindNoteKnowledge(notePanel, delivery) {
		var knowledge = notePanel.querySelector(
			'button[name^="search_knowbaseitem_"]',
		);
		if (knowledge) {
			knowledge
				.closest(".form-field")
				?.classList.add("superpowers-note-knowledge");
			knowledge.classList.add("superpowers-knowledge-search");
			if (!knowledge.dataset.superpowersLabelled) {
				knowledge.dataset.superpowersLabelled = "true";
				knowledge.querySelector("i")?.classList.add("me-1");
				knowledge.insertAdjacentText(
					"beforeend",
					delivery.dataset.knowledgeLabel,
				);
			}
			if (!knowledge.dataset.superpowersBound) {
				knowledge.dataset.superpowersBound = "true";
				knowledge.addEventListener(
					"click",
					() => {
						if (knowledge.dataset.superpowersOpening) {
							return;
						}
						knowledge.dataset.superpowersOpening = "true";
						const insert = insertionTarget(notePanel);
						var parentModal = delivery.closest(".modal");
						if (!parentModal && !delivery.closest(".superpowers-dock")) {
							delete knowledge.dataset.superpowersOpening;
							return;
						}
						var restoreDialogClosing = parentModal
							? preserveModalWhileOpeningKnowledge(parentModal)
							: () => {};
						var modalBindAttempts = 0;
						var bindCurrentKnowledgeModal = () => {
							if (parentModal) document.body.classList.add("modal-open");
							var knowledgeModal = document.getElementById(
								"modal_search_knowbaseitem",
							);
							if (!knowledgeModal) {
								modalBindAttempts += 1;
								if (modalBindAttempts < 25) {
									window.setTimeout(bindCurrentKnowledgeModal, 100);
								} else {
									delete knowledge.dataset.superpowersOpening;
									restoreDialogClosing();
								}
								return;
							}
							delete knowledge.dataset.superpowersOpening;
							restoreDialogClosing();
							knowledgeModal.superpowersInsert = insert;
							bindKnowledgeModal(
								knowledgeModal,
								parentModal,
								delivery.dataset.knowledgeCopyFailed,
								delivery.dataset.knowledgeCopySucceeded,
							);
						};
						bindCurrentKnowledgeModal();
					},
					true,
				);
			}
		}
	}

	return {insertionTarget, bindEmailKnowledge, bindNoteKnowledge, bindKnowledgeModal, bindKnowledgeActionIcons,
		copyKnowledgeArticleContent, preserveModalWhileOpeningKnowledge, selectKnowledgeArticle};
};
