FROM ubuntu:26.04

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl git ca-certificates vim sudo \
    && rm -rf /var/lib/apt/lists/*

ENV USER=tester
ENV HOME=/home/${USER}
ENV PATH="${HOME}/.local/bin:${PATH}"
ENV LANG=C.UTF-8

RUN useradd --create-home --user-group --shell /bin/bash ${USER} \
    && printf '%s\n' "${USER} ALL=(ALL) NOPASSWD:ALL" \
        > /etc/sudoers.d/${USER} \
    && chmod 0440 /etc/sudoers.d/${USER}

USER ${USER}

WORKDIR ${HOME}

RUN mkdir -p ${HOME}/.cache

RUN curl -fsSL https://mise.run | sh

COPY --chown=${USER}:${USER} . ${HOME}/atelier

ARG PROFILE=work-desktop
ARG CACHE_ID=shared

RUN --mount=type=cache,id=apt-cache-${CACHE_ID},target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=apt-lib-${CACHE_ID},target=/var/lib/apt,sharing=locked \
    --mount=type=cache,id=mise-${CACHE_ID},target=/home/tester/.cache/mise,mode=0777,sharing=locked \
    mise -E "${PROFILE}" bootstrap \
      --only packages \
      --from ~/atelier \
      --from-dir ~/.dotfiles \
      --yes

RUN --mount=type=cache,id=mise-downloads-v2-${CACHE_ID},target=/home/tester/.cache/mise,uid=1001,gid=1001,mode=0700,sharing=locked \
    MISE_GITHUB_ATTESTATIONS=false \
    MISE_SLSA=false \
    mise -E "${PROFILE}" bootstrap \
      --skip packages \
      --from ~/atelier \
      --from-dir ~/.dotfiles \
      --skip services \
      --force-dotfiles \
      --yes

CMD ["bash"]
