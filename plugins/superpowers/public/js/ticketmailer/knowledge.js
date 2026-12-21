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
				icon.classList.replace("ti-check", "ti-copy");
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

	function selectKnowledgeArticle(knowledgeModal, itemId) {
		var requestId = (knowledgeModal.superpowersKnowledgeRequestId || 0) + 1;
		knowledgeModal.superpowersKnowledgeRequestId = requestId;
		return window
			.fetch(CFG_GLPI.root_doc + "/Knowbase/KnowbaseItem/" + itemId + "/Content", {
				headers: { "X-Requested-With": "XMLHttpRequest" },
				redirect: "error",
			})
			.then((response) => {
				if (!response.ok) {
					throw new Error("Unable to load knowledge article");
				}
				return response.text();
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
						return copyKnowledgeArticleContent(content);
					});
				} else {
					copyOperation = copyKnowledgeArticleContent(content);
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
			"Text copied";
		knowledgeModal.superpowersParentModal = parentModal;
		knowledgeModal.superpowersKnowledgeRequestId =
			(knowledgeModal.superpowersKnowledgeRequestId || 0) + 1;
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
							if (copied && knowledgeModal.superpowersCopySucceededMessage) {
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
					knowledgeModal.superpowersKnowledgeRequestId += 1;
				}
			});
		});
		knowledgeModal.addEventListener(
			"hidden.bs.modal",
			(event) => {
				if (event.target !== knowledgeModal) {
					return;
				}
				knowledgeModal.superpowersKnowledgeRequestId += 1;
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

	return {bindEmailKnowledge, bindNoteKnowledge, bindKnowledgeModal, bindKnowledgeActionIcons,
		copyKnowledgeArticleContent, preserveModalWhileOpeningKnowledge, selectKnowledgeArticle};
};
